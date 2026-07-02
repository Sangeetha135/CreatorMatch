import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link as RouterLink } from 'react-router-dom';
import useAutoRefresh from '../hooks/useAutoRefresh';
import { useSelector } from 'react-redux';
import {
    Container,
    Box,
    Typography,
    Grid,
    Card,
    CardContent,
    Button,
    Chip,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Alert,
    Tabs,
    Tab,
    Avatar,
    IconButton,
    Tooltip,
    LinearProgress,
    Stack
} from '@mui/material';
import {
    CheckCircle as CheckCircleIcon,
    Cancel as CancelIcon,
    Visibility as VisibilityIcon,
    Download as DownloadIcon,
    FilterList as FilterIcon,
    Payment as PaymentIcon
} from '@mui/icons-material';
import { format } from 'date-fns';
import axios from 'axios';
import { latestContentByCreator, countContentByCreatorForCampaign } from '../utils/contentHelpers';
import ContentYoutubePerformance from '../components/content/ContentYoutubePerformance';
import { needsPublishedYoutubeLink, contentShowsYoutubeAnalytics } from '../utils/contentYoutube';

function buildAcceptedParticipations(campaign) {
    if (!campaign) return [];
    const byId = new Map();
    (campaign.applications || [])
        .filter((a) => a.status === 'accepted')
        .forEach((app) => {
            const id = String(app.influencer?._id ?? app.influencer ?? '');
            if (id) byId.set(id, app.influencer);
        });
    (campaign.invitations?.accepted || []).forEach((inv) => {
        const id = String(inv.influencer?._id ?? inv.influencer ?? '');
        if (id && !byId.has(id)) byId.set(id, inv.influencer);
    });
    return [...byId.entries()].map(([influencerId, influencer]) => ({
        influencerId,
        influencer,
    }));
}

const ContentManagement = () => {
    const { campaignId } = useParams();
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);
    const [campaign, setCampaign] = useState(null);
    const [contentList, setContentList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedTab, setSelectedTab] = useState(0);
    const [reviewDialog, setReviewDialog] = useState({
        open: false,
        content: null,
        feedback: ''
    });
    const [paymentDialog, setPaymentDialog] = useState({
        open: false,
        influencer: null,
        amount: 0
    });

    const fetchCampaignData = useCallback(async () => {
        if (!campaignId) return;
        try {
            setLoading(true);
            const [campaignRes, contentRes] = await Promise.all([
                axios.get(`/api/campaigns/${campaignId}`),
                axios.get(`/api/content/campaign/${campaignId}`)
            ]);
            setCampaign(campaignRes.data);
            setContentList(contentRes.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Error fetching data');
        } finally {
            setLoading(false);
        }
    }, [campaignId]);

    useEffect(() => { fetchCampaignData(); }, [fetchCampaignData]);
    useAutoRefresh(fetchCampaignData);

    const mergeContentIntoState = useCallback((updated) => {
        if (!updated?._id) return;
        const id = String(updated._id);
        setContentList((list) =>
            list.map((c) => (String(c._id) === id ? { ...c, ...updated } : c))
        );
        setReviewDialog((d) =>
            d.content && String(d.content._id) === id
                ? { ...d, content: { ...d.content, ...updated } }
                : d
        );
    }, []);

    const handleReviewContent = (content) => {
        setReviewDialog({
            open: true,
            content,
            feedback: ''
        });
    };

    const handleCloseReviewDialog = () => {
        setReviewDialog({
            open: false,
            content: null,
            feedback: ''
        });
    };

    const handleSubmitReview = async (status) => {
        try {
            await axios.put(`/api/content/${reviewDialog.content._id}/review`, {
                status,
                feedback: reviewDialog.feedback
            });
            
            // Refresh data
            await fetchCampaignData();
            handleCloseReviewDialog();
        } catch (err) {
            setError(err.response?.data?.message || 'Error updating content status');
        }
    };

    const handlePaymentClick = (influencer, amount) => {
        setPaymentDialog({
            open: true,
            influencer,
            amount
        });
    };

    const handleClosePaymentDialog = () => {
        setPaymentDialog({
            open: false,
            influencer: null,
            amount: 0
        });
    };

    /** UPI/OCR on campaign.payments, or succeeded Razorpay Payment doc (same logic as backend). */
    const isInfluencerPaidForCampaign = (influencerOrId) => {
        const id = String(influencerOrId?._id ?? influencerOrId ?? '');
        if (!id || id === 'undefined') return false;
        const map = campaign?.creatorPaymentCompletedMap;
        if (map && Object.prototype.hasOwnProperty.call(map, id)) {
            return !!map[id];
        }
        if (!campaign?.payments?.length) return false;
        const row = campaign.payments.find(
            (p) => String(p.creatorId?._id ?? p.creatorId) === id
        );
        return !!(row && (row.isPaid || row.verifiedByOCR));
    };

    const getInfluencerPaymentState = (influencerOrId) => {
        const id = String(influencerOrId?._id ?? influencerOrId ?? '');
        if (!id || id === 'undefined') return { state: 'unpaid' };

        const map = campaign?.creatorPaymentCompletedMap;
        if (map && Object.prototype.hasOwnProperty.call(map, id) && map[id]) {
            return { state: 'paid' };
        }

        const row = (campaign?.payments || []).find(
            (p) => String(p.creatorId?._id ?? p.creatorId) === id
        );

        if (row && (row.isPaid || row.verifiedByOCR)) return { state: 'paid' };
        if (row && row.underAdminReview) return { state: 'under_review' };
        return { state: 'unpaid' };
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'approved':
                return 'success';
            case 'awaiting_youtube':
                return 'warning';
            case 'rejected':
                return 'error';
            case 'submitted':
                return 'warning';
            case 'draft':
                return 'default';
            case 'not_submitted':
                return 'default';
            case 'partial':
                return 'info';
            default:
                return 'default';
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'approved':
                return <CheckCircleIcon />;
            case 'rejected':
                return <CancelIcon />;
            default:
                return null;
        }
    };

    const requiredDeliverables = Math.max(1, Number(campaign?.numberOfDeliverables) || 1);
    const participations = buildAcceptedParticipations(campaign);
    const latestByCreator = latestContentByCreator(contentList);

    const pendingItems = (contentList || []).filter((c) => c.status === 'submitted');
    const approvedItems = (contentList || []).filter((c) => c.status === 'approved');
    const rejectedItems = (contentList || []).filter((c) => c.status === 'rejected');

    const summaryRows = participations.map(({ influencerId, influencer }) => {
        const counts = countContentByCreatorForCampaign(contentList, influencerId);
        const latest = latestByCreator[influencerId] || null;
        const approvedRowsForCreator = (contentList || []).filter(
            (c) =>
                String(c.creator?._id ?? c.creator) === influencerId &&
                c.status === 'approved'
        );
        const pendingYoutubeCount = approvedRowsForCreator.filter((c) =>
            needsPublishedYoutubeLink(c)
        ).length;
        const hasEnoughApproved = counts.approved >= requiredDeliverables;
        const youtubeLinksComplete =
            hasEnoughApproved && pendingYoutubeCount === 0;

        let rollup = 'not_submitted';
        if (counts.submitted > 0) rollup = 'submitted';
        else if (hasEnoughApproved && pendingYoutubeCount > 0) rollup = 'awaiting_youtube';
        else if (hasEnoughApproved) rollup = 'approved';
        else if (counts.approved > 0 || counts.total > 0) rollup = 'partial';

        return {
            influencerId,
            influencer,
            counts,
            latest,
            rollup,
            pendingYoutubeCount,
            youtubeLinksComplete,
            approvedRowsForCreator,
        };
    });

    const summaryByCreatorId = summaryRows.reduce((acc, row) => {
        acc[row.influencerId] = row;
        return acc;
    }, {});

    const allContentApproved =
        participations.length > 0 &&
        summaryRows.every(
            ({ counts, youtubeLinksComplete }) =>
                counts.approved >= requiredDeliverables &&
                counts.submitted === 0 &&
                youtubeLinksComplete
        );

    const someAwaitingYoutubeLinks = summaryRows.some(
        (r) => r.rollup === 'awaiting_youtube'
    );

    if (loading) {
        return (
            <Container maxWidth="lg" sx={{ py: 4 }}>
                <LinearProgress />
                <Box sx={{ mt: 2, textAlign: 'center' }}>
                    <Typography>Loading content management...</Typography>
                </Box>
            </Container>
        );
    }

    if (error) {
        return (
            <Container maxWidth="lg" sx={{ py: 4 }}>
                <Alert severity="error" sx={{ mb: 2 }}>
                    {error}
                </Alert>
                <Button variant="contained" onClick={() => navigate('/campaigns')}>
                    Back to Campaigns
                </Button>
            </Container>
        );
    }

    return (
        <Container maxWidth="lg" sx={{ py: 4 }}>
            <Box sx={{ mb: 4 }}>
                <Typography variant="h4" component="h1" gutterBottom>
                    Content Management
                </Typography>
                <Typography
                    variant="h6"
                    color="text.secondary"
                    gutterBottom
                    component={RouterLink}
                    to={`/campaigns/${campaignId}`}
                    sx={{
                        color: 'primary.main',
                        textDecoration: 'none',
                        '&:hover': { textDecoration: 'underline' },
                    }}
                >
                    {campaign?.title}
                </Typography>
                
                <Alert severity="info" sx={{ mt: 2 }}>
                    <Typography variant="body2">
                        <strong>{requiredDeliverables}</strong> deliverable(s) required per accepted influencer.
                        Totals: <strong>{approvedItems.length}</strong> approved submission(s),{' '}
                        <strong>{pendingItems.length}</strong> awaiting review,{' '}
                        <strong>{rejectedItems.length}</strong> rejected.
                    </Typography>
                </Alert>

                {someAwaitingYoutubeLinks && (
                    <Alert severity="warning" sx={{ mt: 2 }}>
                        One or more influencers have all deliverables <strong>approved</strong> but still need to
                        add their <strong>public YouTube link(s)</strong> (from Accepted Campaigns). Pay is
                        disabled until those links are added.
                    </Alert>
                )}
                {allContentApproved && (
                    <Alert severity="success" sx={{ mt: 2 }}>
                        Every accepted influencer has the required approved deliverables and public YouTube
                        links. You can move to payment when ready.
                    </Alert>
                )}
            </Box>

            <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
                <Tabs value={selectedTab} onChange={(e, newValue) => setSelectedTab(newValue)}>
                    <Tab label={`Summary (${participations.length})`} />
                    <Tab label={`Pending review (${pendingItems.length})`} />
                    <Tab label={`Approved — all (${approvedItems.length})`} />
                    <Tab label={`Rejected (${rejectedItems.length})`} />
                </Tabs>
            </Box>

            <TableContainer component={Paper}>
                <Table>
                    {selectedTab === 0 ? (
                        <>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Influencer</TableCell>
                                    <TableCell>Deliverable progress</TableCell>
                                    <TableCell>Public links</TableCell>
                                    <TableCell>Overall status</TableCell>
                                    <TableCell>Actions</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {summaryRows.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5}>
                                            <Typography color="text.secondary">
                                                No accepted influencers yet. Accept applications or invitations first.
                                            </Typography>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    summaryRows.map((row) => (
                                        <TableRow key={row.influencerId}>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <Avatar
                                                        src={
                                                            row.influencer?.profilePictureUrl ||
                                                            row.influencer?.profilePicture
                                                        }
                                                        sx={{ width: 40, height: 40 }}
                                                    >
                                                        {row.influencer?.name?.[0]?.toUpperCase()}
                                                    </Avatar>
                                                    <Box>
                                                        <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
                                                            {row.influencer?.name || 'Unknown'}
                                                        </Typography>
                                                        <Typography variant="caption" color="text.secondary" display="block">
                                                            {row.influencer?.email}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2">
                                                    <strong>{row.counts.approved}</strong> approved /{' '}
                                                    <strong>{requiredDeliverables}</strong> required
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary" display="block">
                                                    {row.counts.submitted} awaiting review · {row.counts.rejected}{' '}
                                                    rejected
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                {row.approvedRowsForCreator.length === 0 ? (
                                                    <Typography variant="caption" color="text.secondary">
                                                        —
                                                    </Typography>
                                                ) : (
                                                    <>
                                                        <Typography variant="body2">
                                                            <strong>
                                                                {row.approvedRowsForCreator.length -
                                                                    row.pendingYoutubeCount}
                                                            </strong>
                                                            {' / '}
                                                            <strong>{row.approvedRowsForCreator.length}</strong> on
                                                            approved deliverables
                                                        </Typography>
                                                        <Typography variant="caption" color="text.secondary" display="block">
                                                            {row.pendingYoutubeCount > 0
                                                                ? `${row.pendingYoutubeCount} public YouTube link(s) still needed`
                                                                : 'All required links added'}
                                                        </Typography>
                                                    </>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={
                                                        row.rollup === 'not_submitted'
                                                            ? 'Nothing submitted'
                                                            : row.rollup === 'partial'
                                                              ? 'In progress'
                                                              : row.rollup === 'submitted'
                                                                ? 'Needs review'
                                                                : row.rollup === 'awaiting_youtube'
                                                                  ? 'Awaiting YouTube links'
                                                                  : row.rollup === 'approved'
                                                                    ? 'Ready to pay'
                                                                    : row.rollup
                                                    }
                                                    color={getStatusColor(row.rollup)}
                                                    size="small"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                                    {row.counts.submitted > 0 && (
                                                        <Button size="small" onClick={() => setSelectedTab(1)}>
                                                            Open pending
                                                        </Button>
                                                    )}
                                                    {(() => {
                                                        const payState = getInfluencerPaymentState(row.influencerId);
                                                        if (payState.state === 'paid') {
                                                            return (
                                                                <Chip
                                                                    label="Paid"
                                                                    color="success"
                                                                    size="small"
                                                                    variant="outlined"
                                                                />
                                                            );
                                                        }
                                                        if (payState.state === 'under_review') {
                                                            return (
                                                                <Chip
                                                                    label="Under Review"
                                                                    color="warning"
                                                                    size="small"
                                                                    variant="outlined"
                                                                />
                                                            );
                                                        }
                                                        if (!row.youtubeLinksComplete) return null;
                                                        return (
                                                            <Button
                                                                size="small"
                                                                variant="outlined"
                                                                startIcon={<PaymentIcon />}
                                                                onClick={() =>
                                                                    handlePaymentClick(
                                                                        row.influencer,
                                                                        campaign?.budget || 0
                                                                    )
                                                                }
                                                            >
                                                                Pay
                                                            </Button>
                                                        );
                                                    })()}
                                                </Stack>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </>
                    ) : (
                        <>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Influencer</TableCell>
                                    <TableCell>Content type</TableCell>
                                    <TableCell>Platform</TableCell>
                                    <TableCell>Status</TableCell>
                                    <TableCell>Submitted</TableCell>
                                    <TableCell>Actions</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {(() => {
                                    const items =
                                        selectedTab === 1
                                            ? pendingItems
                                            : selectedTab === 2
                                              ? approvedItems
                                              : rejectedItems;
                                    if (items.length === 0) {
                                        return (
                                            <TableRow>
                                                <TableCell colSpan={6}>
                                                    <Typography color="text.secondary">
                                                        No items in this view.
                                                    </Typography>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    }
                                    return items.map((content) => {
                                    const inf = content.creator;
                                    return (
                                        <React.Fragment key={String(content._id)}>
                                        <TableRow>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <Avatar
                                                        src={inf?.profilePictureUrl || inf?.profilePicture}
                                                        sx={{ width: 40, height: 40 }}
                                                    >
                                                        {inf?.name?.[0]?.toUpperCase()}
                                                    </Avatar>
                                                    <Box>
                                                        <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
                                                            {inf?.name || 'Unknown'}
                                                        </Typography>
                                                        <Typography variant="caption" color="text.secondary">
                                                            {inf?.email}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={content.deliverableType || '—'}
                                                    size="small"
                                                    variant="outlined"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={content.platform || '—'}
                                                    size="small"
                                                    variant="outlined"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.5 }}>
                                                <Chip
                                                    label={content.status}
                                                    color={getStatusColor(content.status)}
                                                    icon={getStatusIcon(content.status)}
                                                    size="small"
                                                />
                                                {needsPublishedYoutubeLink(content) && (
                                                    <Chip
                                                        label="Awaiting YouTube link"
                                                        size="small"
                                                        color="info"
                                                        variant="outlined"
                                                    />
                                                )}
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                {content.submittedAt
                                                    ? format(new Date(content.submittedAt), 'MMM d, yyyy')
                                                    : '—'}
                                            </TableCell>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                                    <Tooltip title="View content">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => window.open(content.contentUrl, '_blank')}
                                                        >
                                                            <VisibilityIcon />
                                                        </IconButton>
                                                    </Tooltip>
                                                    {content.status === 'submitted' && (
                                                        <>
                                                            <Button
                                                                size="small"
                                                                variant="contained"
                                                                color="success"
                                                                startIcon={<CheckCircleIcon />}
                                                                onClick={() => handleReviewContent(content)}
                                                            >
                                                                Approve
                                                            </Button>
                                                            <Button
                                                                size="small"
                                                                variant="contained"
                                                                color="error"
                                                                startIcon={<CancelIcon />}
                                                                onClick={() => handleReviewContent(content)}
                                                            >
                                                                Reject
                                                            </Button>
                                                        </>
                                                    )}
                                                    {content.status === 'approved' &&
                                                        (() => {
                                                            const creatorId = String(inf?._id ?? inf ?? '');
                                                            const row = summaryByCreatorId[creatorId];
                                                            const payState = getInfluencerPaymentState(creatorId);

                                                            if (payState.state === 'paid') {
                                                                return (
                                                                    <Chip
                                                                        label="Paid"
                                                                        color="success"
                                                                        size="small"
                                                                        variant="outlined"
                                                                    />
                                                                );
                                                            }
                                                            if (payState.state === 'under_review') {
                                                                return (
                                                                    <Chip
                                                                        label="Under Review"
                                                                        color="warning"
                                                                        size="small"
                                                                        variant="outlined"
                                                                    />
                                                                );
                                                            }
                                                            if (!row?.youtubeLinksComplete) return null;
                                                            return (
                                                                <Button
                                                                    size="small"
                                                                    variant="outlined"
                                                                    color="primary"
                                                                    startIcon={<PaymentIcon />}
                                                                    onClick={() =>
                                                                        handlePaymentClick(
                                                                            inf,
                                                                            campaign?.budget || 0
                                                                        )
                                                                    }
                                                                >
                                                                    Pay
                                                                </Button>
                                                            );
                                                        })()}
                                                </Box>
                                            </TableCell>
                                        </TableRow>
                                        {contentShowsYoutubeAnalytics(content) && (
                                            <TableRow>
                                                <TableCell colSpan={6} sx={{ p: 0, borderBottom: 'none' }}>
                                                    <ContentYoutubePerformance
                                                        content={content}
                                                        onUpdated={mergeContentIntoState}
                                                    />
                                                </TableCell>
                                            </TableRow>
                                        )}
                                        </React.Fragment>
                                    );
                                });
                                })()}
                            </TableBody>
                        </>
                    )}
                </Table>
            </TableContainer>

            {/* Review Dialog */}
            <Dialog 
                open={reviewDialog.open} 
                onClose={handleCloseReviewDialog}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>
                    Review Content - {reviewDialog.content?.creator?.name}
                </DialogTitle>
                <DialogContent>
                    <Box sx={{ mb: 2 }}>
                        <Typography variant="subtitle2" gutterBottom>
                            Content Details
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            Type: {reviewDialog.content?.deliverableType} | 
                            Platform: {reviewDialog.content?.platform}
                        </Typography>
                        <Button
                            variant="outlined"
                            startIcon={<VisibilityIcon />}
                            onClick={() => window.open(reviewDialog.content?.contentUrl, '_blank')}
                            sx={{ mt: 1 }}
                        >
                            View Content
                        </Button>
                        {reviewDialog.content && contentShowsYoutubeAnalytics(reviewDialog.content) && (
                            <Box sx={{ mt: 1 }}>
                                <ContentYoutubePerformance
                                    content={reviewDialog.content}
                                    onUpdated={mergeContentIntoState}
                                    defaultExpanded
                                />
                            </Box>
                        )}
                        {reviewDialog.content && needsPublishedYoutubeLink(reviewDialog.content) && (
                            <Alert severity="info" sx={{ mt: 1 }}>
                                After you approve, the creator adds their public YouTube link from Accepted Campaigns — then stats appear here.
                            </Alert>
                        )}
                    </Box>
                    
                    <TextField
                        fullWidth
                        multiline
                        rows={4}
                        label="Feedback (optional)"
                        value={reviewDialog.feedback}
                        onChange={(e) => setReviewDialog({
                            ...reviewDialog,
                            feedback: e.target.value
                        })}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleCloseReviewDialog}>Cancel</Button>
                    <Button 
                        onClick={() => handleSubmitReview('rejected')}
                        color="error"
                        variant="contained"
                    >
                        Reject
                    </Button>
                    <Button 
                        onClick={() => handleSubmitReview('approved')}
                        color="success"
                        variant="contained"
                    >
                        Approve
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Payment Dialog */}
            <Dialog 
                open={paymentDialog.open} 
                onClose={handleClosePaymentDialog}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>
                    Payment for {paymentDialog.influencer?.name}
                </DialogTitle>
                <DialogContent>
                    <Box sx={{ mb: 2 }}>
                        <Typography variant="body1" gutterBottom>
                            Amount: ₹{paymentDialog.amount}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            UPI ID: {paymentDialog.influencer?.upiId}
                        </Typography>
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleClosePaymentDialog}>Cancel</Button>
                    <Button 
                        onClick={() => {
                            // Navigate to payment page with QR code
                            navigate(`/campaigns/${campaignId}/payment`, {
                                state: {
                                    influencer: paymentDialog.influencer,
                                    amount: paymentDialog.amount
                                }
                            });
                            handleClosePaymentDialog();
                        }}
                        color="primary"
                        variant="contained"
                    >
                        Generate QR Code
                    </Button>
                </DialogActions>
            </Dialog>
        </Container>
    );
};

export default ContentManagement; 