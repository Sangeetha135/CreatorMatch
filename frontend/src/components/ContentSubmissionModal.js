import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import {
    Modal,
    Box,
    Typography,
    Button,
    TextField,
    IconButton,
    CircularProgress,
    Alert,
    FormControl,
    InputLabel,
    Select,
    MenuItem
} from '@mui/material';
import { Close as CloseIcon, Link as LinkIcon } from '@mui/icons-material';
import axios from '../utils/axiosConfig';
import {
    contentUrlMatchesUrlType,
    normalizeContentUrl,
    isValidHttpUrl,
} from '../utils/contentUrlValidation';

const style = {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 600,
    maxHeight: '90vh',
    bgcolor: 'background.paper',
    boxShadow: 24,
    p: 4,
    borderRadius: 2,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
};

const ContentSubmissionModal = ({ open, onClose, campaign }) => {
    const { user } = useSelector((state) => state.auth);
    const uid = user?._id ?? user?.id;
    const paymentDoneForInfluencer =
        campaign?.influencerPaymentCompleted === true ||
        (() => {
            if (!uid || !campaign?.payments?.length) return false;
            const row = campaign.payments.find(
                (p) => p.creatorId?.toString() === String(uid)
            );
            return !!(row && (row.isPaid || row.verifiedByOCR));
        })();

    const isCampaignActive = campaign?.status === "active";
    const isCampaignEnded =
        campaign?.status === "completed" ||
        (campaign?.endDate && new Date() > new Date(campaign.endDate));
    const [contentUrl, setContentUrl] = useState('');
    const [urlType, setUrlType] = useState('');
    const [description, setDescription] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (paymentDoneForInfluencer) {
            setError('Payment has already been completed for this campaign.');
            return;
        }
        if (!urlType) {
            setError('Please select a URL type');
            return;
        }
        if (!contentUrl?.trim()) {
            setError('Please enter a valid URL');
            return;
        }
        if (!normalizeContentUrl(contentUrl) || !isValidHttpUrl(contentUrl)) {
            setError('Please enter a valid URL (include https:// or we will add it)');
            return;
        }
        if (!contentUrlMatchesUrlType(contentUrl, urlType)) {
            setError(
                'The link does not match the selected URL type. Choose the type that matches where the link is hosted (e.g. drive.google.com for Google Drive).'
            );
            return;
        }

        setLoading(true);
        setError(null);

        try {
            await axios.post('/api/content/submit', {
                campaignId: campaign._id,
                contentUrl: normalizeContentUrl(contentUrl),
                urlType,
                description
            });

            setSuccess(true);
            setLoading(false);
            setTimeout(() => {
                onClose();
                setSuccess(false);
                setContentUrl('');
                setUrlType('');
                setDescription('');
            }, 2000);
        } catch (error) {
            console.error('Content submission error:', error);
            setError(error.response?.data?.message || 'Error submitting content');
            setLoading(false);
        }
    };

    const handleClose = () => {
        if (!loading) {
            setContentUrl('');
            setUrlType('');
            setDescription('');
            setError(null);
            setSuccess(false);
            onClose();
        }
    };

    const urlReady =
        !paymentDoneForInfluencer &&
        Boolean(contentUrl?.trim()) &&
        Boolean(urlType) &&
        Boolean(normalizeContentUrl(contentUrl)) &&
        isValidHttpUrl(contentUrl) &&
        contentUrlMatchesUrlType(contentUrl, urlType);

    return (
        <Modal
            open={open}
            onClose={handleClose}
            aria-labelledby="content-submission-modal"
        >
            <Box sx={style}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6" component="h2">
                        Submit Content for {campaign?.title}
                    </Typography>
                    {!loading && (
                        <IconButton onClick={handleClose} size="small">
                            <CloseIcon />
                        </IconButton>
                    )}
                </Box>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {paymentDoneForInfluencer && (
                        <Alert severity="success">
                            Payment for this campaign has been completed. You cannot submit additional content.
                        </Alert>
                    )}
                    {error && (
                        <Alert severity="error">
                            {error}
                        </Alert>
                    )}

                    {success && (
                        <Alert severity="success">
                            Content submitted successfully!
                        </Alert>
                    )}

                    <Alert severity="info" sx={{ mb: 1 }}>
                        Submit a <strong>review link</strong> (Google Drive, Dropbox, OneDrive, etc.) so the brand can
                        approve or request changes before you publish. After approval, you&apos;ll add your{' '}
                        <strong>public YouTube link</strong> from <strong>Accepted Campaigns</strong> — that&apos;s when
                        video analytics appear.
                        {campaign?.numberOfDeliverables != null && (
                            <>
                                {" "}
                                You can have up to <strong>{Number(campaign.numberOfDeliverables) || 1}</strong>{" "}
                                deliverable(s) in review or approved at once — submit <strong>one link per
                                deliverable</strong>.
                            </>
                        )}
                    </Alert>

                    <FormControl fullWidth required>
                        <InputLabel id="url-type-label">URL Type</InputLabel>
                        <Select
                            labelId="url-type-label"
                            value={urlType}
                            label="URL Type"
                            onChange={(e) => {
                                setUrlType(e.target.value);
                                setError(null);
                            }}
                            disabled={paymentDoneForInfluencer}
                        >
                            <MenuItem value="googledrive">Google Drive</MenuItem>
                            <MenuItem value="dropbox">Dropbox</MenuItem>
                            <MenuItem value="onedrive">OneDrive</MenuItem>
                            <MenuItem value="other">Other</MenuItem>
                        </Select>
                    </FormControl>

                    <TextField
                        fullWidth
                        label="Content URL"
                        value={contentUrl}
                        onChange={(e) => {
                            setContentUrl(e.target.value);
                            setError(null);
                        }}
                        placeholder="https://..."
                        required
                        disabled={paymentDoneForInfluencer}
                        error={
                            (!!error && error.toLowerCase().includes('url')) ||
                            (!!urlType &&
                                !!contentUrl.trim() &&
                                !contentUrlMatchesUrlType(contentUrl, urlType))
                        }
                        helperText={
                            urlType &&
                            contentUrl.trim() &&
                            !contentUrlMatchesUrlType(contentUrl, urlType)
                                ? 'This URL does not match the selected URL type.'
                                : ''
                        }
                    />

                    <TextField
                        fullWidth
                        label="Description"
                        multiline
                        rows={3}
                        maxRows={5}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Add a description of your content..."
                        required
                        disabled={paymentDoneForInfluencer}
                    />

                    <Box sx={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        gap: 2,
                        mt: 2,
                        pt: 2,
                        borderTop: '1px solid',
                        borderColor: 'divider'
                    }}>
                        <Button
                            variant="outlined"
                            onClick={handleClose}
                            disabled={loading}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="contained"
                            color="primary"
                            disabled={
                                loading ||
                                paymentDoneForInfluencer ||
                                !isCampaignActive ||
                                isCampaignEnded ||
                                !description.trim() ||
                                !urlReady
                            }
                            startIcon={loading ? <CircularProgress size={20} /> : <LinkIcon />}
                        >
                            {loading
                                ? 'Submitting...'
                                : paymentDoneForInfluencer
                                  ? 'Payment complete'
                                  : !isCampaignActive
                                    ? isCampaignEnded
                                      ? 'Campaign ended'
                                      : 'Only active campaigns'
                                    : 'Submit Content'}
                        </Button>
                    </Box>
                </form>
            </Box>
        </Modal>
    );
};

export default ContentSubmissionModal; 