import React, { useCallback, useEffect, useState } from 'react';
import useAutoRefresh from '../hooks/useAutoRefresh';
import { useSelector } from 'react-redux';
import {
    Container,
    Typography,
    Grid,
    Card,
    CardContent,
    Box,
    Chip,
    Button,
    LinearProgress,
    Paper,
    Avatar,
    Divider,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
} from '@mui/material';
import { Delete as DeleteIcon, ArrowForward as ArrowForwardIcon } from '@mui/icons-material';
import { Link as RouterLink } from 'react-router-dom';
import api from '../services/api';
import { format, isValid, parseISO } from 'date-fns';
import './CompletedCampaigns.css';
import { formatINR } from '../utils/currency';

const SUBMISSIONS_PREVIEW_COUNT = 2;

const ACCENT_COLORS = ['#60a5fa', '#a78bfa', '#34d399', '#fbbf24', '#fb7185'];

function formatDateRange(startDate, endDate) {
    const s = startDate ? parseISO(startDate) : null;
    const e = endDate ? parseISO(endDate) : null;
    if (!s || !isValid(s) || !e || !isValid(e)) return 'Not specified';
    if (s.getFullYear() === e.getFullYear()) {
        return `${format(s, 'MMM d')} – ${format(e, 'MMM d, yyyy')}`;
    }
    return `${format(s, 'MMM d, yyyy')} – ${format(e, 'MMM d, yyyy')}`;
}

function CompletedCampaignCard({
    campaign,
    index,
    user,
    formatDate,
    formatCurrency,
    handleDeleteClick,
    onOpenSubmissions,
}) {
    const approved = campaign.approvedContent || [];
    const showViewMore = approved.length > SUBMISSIONS_PREVIEW_COUNT;
    const visibleList = approved.slice(0, SUBMISSIONS_PREVIEW_COUNT);
    const remaining = Math.max(0, approved.length - SUBMISSIONS_PREVIEW_COUNT);
    const accent = ACCENT_COLORS[index % ACCENT_COLORS.length];

    return (
        <Box className="completed-campaign-card-shell" sx={{ '--accent': accent }}>
          <Card
              className="campaign-card"
              sx={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}
          >
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', py: 3, px: { xs: 2, sm: 3 } }}>
                <Box className="campaign-header" display="flex" justifyContent="space-between" alignItems="flex-start" gap={1}>
                    <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap" sx={{ minWidth: 0 }}>
                        <Typography
                            variant="h4"
                            component={RouterLink}
                            to={`/campaigns/${campaign._id}`}
                            sx={{
                                color: 'primary.main',
                                textDecoration: 'none',
                                fontWeight: 600,
                                fontSize: { xs: '1.35rem', sm: '1.5rem' },
                                '&:hover': { textDecoration: 'underline' },
                            }}
                        >
                            {campaign.title}
                        </Typography>
                        <Chip label="Completed" color="success" size="medium" />
                    </Box>
                    {user.role === 'brand' && user._id === campaign.brand?._id && (
                        <IconButton
                            color="error"
                            onClick={() => handleDeleteClick(campaign)}
                            size="medium"
                            aria-label="Delete campaign"
                        >
                            <DeleteIcon fontSize="medium" />
                        </IconButton>
                    )}
                </Box>

                <Grid container spacing={2} sx={{ mt: 1 }}>
                    <Grid item xs={12} sm={6}>
                        <Typography variant="subtitle2" color="text.secondary" display="block" sx={{ mb: 0.75, fontSize: '1rem' }}>
                            Brand
                        </Typography>
                        <Box display="flex" alignItems="center" gap={1}>
                            <Avatar
                                src={campaign.brand?.logoUrl}
                                alt={campaign.brand?.companyName}
                                sx={{ width: 44, height: 44 }}
                            >
                                {campaign.brand?.companyName?.[0]}
                            </Avatar>
                            <Typography variant="body1">{campaign.brand?.companyName}</Typography>
                        </Box>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <Typography variant="subtitle2" color="text.secondary" display="block" sx={{ mb: 0.75, fontSize: '1rem' }}>
                            Timeline
                        </Typography>
                        <Typography variant="body1" color="text.primary">
                            {formatDateRange(campaign.startDate, campaign.endDate)}
                        </Typography>
                        <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
                            Completed {formatDate(campaign.completedDate)}
                        </Typography>
                    </Grid>
                </Grid>

                <Divider sx={{ my: 2, borderColor: 'divider' }} />

                <Box>
                    <Typography variant="subtitle2" color="text.secondary" display="block" sx={{ mb: 0.75, fontSize: '1rem' }}>
                        Description
                    </Typography>
                    <Typography
                        variant="body1"
                        color="text.primary"
                        sx={{
                            whiteSpace: 'pre-wrap',
                            fontSize: '1.0625rem',
                            lineHeight: 1.6,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                        }}
                        title={(campaign.description || '').trim()}
                    >
                        {campaign.description}
                    </Typography>
                </Box>

                <Divider sx={{ my: 2, borderColor: 'divider' }} />

                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 1,
                    }}
                >
                    <Typography variant="subtitle2" color="text.secondary" sx={{ fontSize: '1rem' }}>
                        Compensation
                    </Typography>
                    <Box
                        component="span"
                        sx={{
                            px: 2.5,
                            py: 1,
                            borderRadius: 999,
                            bgcolor: 'action.hover',
                            color: 'primary.main',
                            fontWeight: 600,
                            fontSize: '1.0625rem',
                        }}
                    >
                        {formatCurrency(campaign.compensation || campaign.budget)}
                    </Box>
                </Box>

                <Divider sx={{ my: 2, borderColor: 'divider' }} />

                <Typography variant="h6" fontWeight={600} sx={{ mb: 1.5, fontSize: '1.15rem' }}>
                    Content Submissions
                </Typography>

                {approved.length === 0 ? (
                    <Typography variant="body1" color="text.secondary" sx={{ fontSize: '1.0625rem' }}>
                        No content submissions yet.
                    </Typography>
                ) : (
                    <>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            {visibleList.map((content) => (
                                <Paper
                                    key={content._id}
                                    variant="outlined"
                                    sx={{
                                        px: 1.5,
                                        py: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1,
                                        borderRadius: 2,
                                        borderColor: 'rgba(15, 39, 68, 0.10)',
                                        bgcolor: 'rgba(255,255,255,0.75)',
                                    }}
                                >
                                    <Box display="flex" alignItems="center" gap={1.5} sx={{ minWidth: 0 }}>
                                        <Avatar
                                            src={content.creator?.profilePictureUrl}
                                            sx={{ width: 44, height: 44, flexShrink: 0 }}
                                        >
                                            {content.creator?.name?.[0]}
                                        </Avatar>
                                        <Typography variant="body1" noWrap title={content.creator?.name}>
                                            {content.creator?.name || 'Unknown Creator'}
                                        </Typography>
                                    </Box>
                                    <Button
                                        variant="outlined"
                                        size="small"
                                        href={content.contentUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        endIcon={<ArrowForwardIcon />}
                                        sx={{
                                            flexShrink: 0,
                                            textTransform: 'none',
                                            fontSize: '0.9rem',
                                            borderRadius: 2,
                                            px: 1.5,
                                            py: 0.75,
                                            bgcolor: 'rgba(37, 99, 235, 0.04)',
                                            borderColor: 'rgba(37, 99, 235, 0.25)',
                                            '&:hover': { bgcolor: 'rgba(37, 99, 235, 0.08)', borderColor: 'rgba(37, 99, 235, 0.35)' },
                                        }}
                                    >
                                        View Content
                                    </Button>
                                </Paper>
                            ))}
                        </Box>
                        {showViewMore && (
                            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1.5 }}>
                                <Button
                                    size="medium"
                                    onClick={() => onOpenSubmissions?.(campaign)}
                                    sx={{ textTransform: 'none', fontSize: '0.95rem' }}
                                >
                                    View more{remaining ? ` (+${remaining})` : ''}
                                </Button>
                            </Box>
                        )}
                    </>
                )}
            </CardContent>
          </Card>
        </Box>
    );
}

const CompletedCampaigns = () => {
    const [campaigns, setCampaigns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [campaignToDelete, setCampaignToDelete] = useState(null);
    const [submissionsModalOpen, setSubmissionsModalOpen] = useState(false);
    const [submissionsCampaign, setSubmissionsCampaign] = useState(null);
    const { user } = useSelector((state) => state.auth);

    const fetchCompletedCampaigns = useCallback(async () => {
        try {
            setLoading(true);
            const response = await api.get('/api/campaigns/completed');
            setCampaigns(response.data);
            setLoading(false);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to fetch completed campaigns');
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchCompletedCampaigns(); }, [fetchCompletedCampaigns]);
    useAutoRefresh(fetchCompletedCampaigns);

    const formatDate = (dateString) => {
        if (!dateString) return 'Not specified';
        const date = parseISO(dateString);
        return isValid(date) ? format(date, 'MMM dd, yyyy') : 'Invalid date';
    };

    const formatCurrency = (amount) => formatINR(amount || 0);

    const handleDeleteClick = (campaign) => {
        setCampaignToDelete(campaign);
        setDeleteDialogOpen(true);
    };

    const handleDeleteConfirm = async () => {
        try {
            await api.delete(`/api/campaigns/${campaignToDelete._id}`);
            setCampaigns(campaigns.filter((c) => c._id !== campaignToDelete._id));
            setDeleteDialogOpen(false);
            setCampaignToDelete(null);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to delete campaign');
        }
    };

    const openSubmissionsModal = (campaign) => {
        setSubmissionsCampaign(campaign);
        setSubmissionsModalOpen(true);
    };

    const closeSubmissionsModal = () => {
        setSubmissionsModalOpen(false);
        setSubmissionsCampaign(null);
    };

    if (loading) {
        return (
            <Container maxWidth="lg" sx={{ py: 4 }}>
                <LinearProgress />
                <Box sx={{ mt: 2, textAlign: 'center' }}>
                    <Typography variant="body1" sx={{ fontSize: '1.125rem' }}>Loading completed campaigns...</Typography>
                </Box>
            </Container>
        );
    }

    if (error) {
        return (
            <Container maxWidth="lg" sx={{ py: 4 }}>
                <Box sx={{ textAlign: 'center', color: 'error.main' }}>
                    <Typography variant="body1" sx={{ fontSize: '1.125rem' }}>{error}</Typography>
                </Box>
            </Container>
        );
    }

    if (campaigns.length === 0) {
        return (
            <Container maxWidth="lg" sx={{ py: 4 }}>
                <Paper sx={{ p: 3, textAlign: 'center' }}>
                    <Typography variant="h5" color="text.secondary">
                        No completed campaigns found
                    </Typography>
                </Paper>
            </Container>
        );
    }

    return (
        <Box className="completed-campaigns-page">
        <Container maxWidth="lg" sx={{ py: 4 }}>
            <Typography variant="h3" component="h1" gutterBottom sx={{ fontSize: { xs: '1.75rem', sm: '2.125rem' } }}>
                Completed Campaigns
            </Typography>

            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))',
                    gap: 3,
                    alignItems: 'stretch',
                    '@media (max-width: 480px)': {
                        gridTemplateColumns: '1fr',
                    },
                }}
            >
                {campaigns.map((campaign, index) => (
                    <Box key={campaign._id} sx={{ display: 'flex', minWidth: 0 }}>
                        <CompletedCampaignCard
                            campaign={campaign}
                            index={index}
                            user={user}
                            formatDate={formatDate}
                            formatCurrency={formatCurrency}
                            handleDeleteClick={handleDeleteClick}
                            onOpenSubmissions={openSubmissionsModal}
                        />
                    </Box>
                ))}
            </Box>

            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
                <DialogTitle>Delete Campaign</DialogTitle>
                <DialogContent>
                    <Typography>
                        Are you sure you want to delete this campaign? This action cannot be undone.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
                    <Button onClick={handleDeleteConfirm} color="error">
                        Delete
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog
                open={submissionsModalOpen}
                onClose={closeSubmissionsModal}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle sx={{ pr: 6 }}>
                    Content Submissions
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {submissionsCampaign?.title || ''}
                    </Typography>
                </DialogTitle>
                <DialogContent dividers>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {(submissionsCampaign?.approvedContent || []).map((content) => (
                            <Paper
                                key={content._id}
                                variant="outlined"
                                sx={{
                                    px: 1.5,
                                    py: 1,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 1,
                                    borderRadius: 2,
                                    borderColor: 'rgba(15, 39, 68, 0.10)',
                                    bgcolor: 'rgba(255,255,255,0.75)',
                                }}
                            >
                                <Box display="flex" alignItems="center" gap={1.5} sx={{ minWidth: 0 }}>
                                    <Avatar
                                        src={content.creator?.profilePictureUrl}
                                        sx={{ width: 44, height: 44, flexShrink: 0 }}
                                    >
                                        {content.creator?.name?.[0]}
                                    </Avatar>
                                    <Typography variant="body1" noWrap title={content.creator?.name}>
                                        {content.creator?.name || 'Unknown Creator'}
                                    </Typography>
                                </Box>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    href={content.contentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    endIcon={<ArrowForwardIcon />}
                                    sx={{
                                        flexShrink: 0,
                                        textTransform: 'none',
                                        fontSize: '0.9rem',
                                        borderRadius: 2,
                                        px: 1.5,
                                        py: 0.75,
                                        bgcolor: 'rgba(37, 99, 235, 0.04)',
                                        borderColor: 'rgba(37, 99, 235, 0.25)',
                                        '&:hover': { bgcolor: 'rgba(37, 99, 235, 0.08)', borderColor: 'rgba(37, 99, 235, 0.35)' },
                                    }}
                                >
                                    View Content
                                </Button>
                            </Paper>
                        ))}
                        {(submissionsCampaign?.approvedContent || []).length === 0 && (
                            <Typography variant="body2" color="text.secondary">
                                No content submissions yet.
                            </Typography>
                        )}
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={closeSubmissionsModal} sx={{ textTransform: 'none' }}>
                        Close
                    </Button>
                </DialogActions>
            </Dialog>
        </Container>
        </Box>
    );
};

export default CompletedCampaigns;
