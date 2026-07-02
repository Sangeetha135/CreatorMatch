import React, { useState, useEffect } from 'react';
import { useParams, useLocation, useNavigate, Link as RouterLink } from 'react-router-dom';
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
    Paper,
    Alert,
    LinearProgress,
    Divider,
    List,
    ListItem,
    ListItemText,
    ListItemAvatar,
    Avatar,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField
} from '@mui/material';
import {
    QrCode as QrCodeIcon,
    Payment as PaymentIcon,
    CheckCircle as CheckCircleIcon,
    Pending as PendingIcon,
    Receipt as ReceiptIcon,
    ArrowBack as ArrowBackIcon
} from '@mui/icons-material';
import { QRCodeSVG } from 'qrcode.react';
import api from '../services/api';
import { needsPublishedYoutubeLink } from '../utils/contentYoutube';

const CampaignPayment = () => {
    const { campaignId } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);
    const [campaign, setCampaign] = useState(null);
    const [approvedInfluencers, setApprovedInfluencers] = useState([]);
    const [allCreatorsFullyApproved, setAllCreatorsFullyApproved] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [qrError, setQrError] = useState(null);
    const [selectedInfluencer, setSelectedInfluencer] = useState(null);
    const [qrDialog, setQrDialog] = useState({
        open: false,
        influencer: null,
        amount: 0,
        qrData: null
    });
    const [receiptDialog, setReceiptDialog] = useState({
        open: false,
        influencer: null,
        amount: 0
    });
    const [receiptFile, setReceiptFile] = useState(null);
    const [uploadStatus, setUploadStatus] = useState('');

    useEffect(() => {
        if (campaignId) {
            fetchCampaignData();
        }
    }, [campaignId]);

    const fetchCampaignData = async () => {
        try {
            setLoading(true);
            const [campaignRes, contentRes] = await Promise.all([
                api.get(`/api/campaigns/${campaignId}`),
                api.get(`/api/content/campaign/${campaignId}`)
            ]);
            
            console.log('Campaign Data:', campaignRes.data);
            console.log('Content Data:', contentRes.data);
            
            setCampaign(campaignRes.data);

            const campaigns = campaignRes.data;
            const allContent = contentRes.data || [];
            const required = campaigns.numberOfDeliverables || 1;

            // Invited + applied creators are treated the same for payment readiness
            const mergedById = new Map();
            const addParticipant = (influencer) => {
                const id = String(influencer?._id ?? influencer ?? '');
                if (!id) return;
                if (typeof influencer === 'object' && influencer?.name) {
                    mergedById.set(id, influencer);
                } else if (!mergedById.has(id)) {
                    mergedById.set(id, { _id: id });
                }
            };
            (campaigns.applications || [])
                .filter((app) => app.status === 'accepted')
                .forEach((app) => addParticipant(app.influencer));
            (campaigns.invitations?.accepted || []).forEach((inv) =>
                addParticipant(inv.influencer)
            );

            const acceptedIds = [...mergedById.keys()];

            const creatorReadyForPayment = (influencerId) => {
                const approvedPieces = allContent.filter(
                    (c) =>
                        String(c.creator?._id ?? c.creator) === influencerId &&
                        c.status === 'approved'
                );
                if (approvedPieces.length < required) return false;
                return approvedPieces.every((c) => !needsPublishedYoutubeLink(c));
            };

            const everyoneHasEnough =
                acceptedIds.length > 0 &&
                acceptedIds.every((id) => creatorReadyForPayment(id));
            setAllCreatorsFullyApproved(everyoneHasEnough);

            const acceptedInfluencers = acceptedIds
                .map((influencerId) => {
                    if (!creatorReadyForPayment(influencerId)) return null;

                    const approvedPieces = allContent.filter(
                        (c) =>
                            String(c.creator?._id ?? c.creator) === influencerId &&
                            c.status === 'approved'
                    );
                    const latest = approvedPieces.sort(
                        (a, b) =>
                            new Date(b.createdAt || b.updatedAt || 0) -
                            new Date(a.createdAt || a.updatedAt || 0)
                    )[0];
                    if (!latest) return null;

                    const count = approvedPieces.length;
                    const influencer = mergedById.get(influencerId);
                    const contentCreator = latest.creator;
                    if (typeof influencer === 'object' && influencer?.name) {
                        return {
                            ...influencer,
                            // Invites often omit upiId on campaign payload; content creator is populated with it
                            upiId:
                                influencer.upiId ||
                                contentCreator?.upiId ||
                                'Not provided',
                            profilePicture:
                                influencer.profilePicture ||
                                contentCreator?.profilePicture,
                            profilePictureUrl:
                                influencer.profilePictureUrl ||
                                contentCreator?.profilePictureUrl,
                            contentId: latest._id,
                            contentType: latest.deliverableType || 'Not specified',
                            platform: latest.platform || 'Not specified',
                            submittedAt: latest.submittedAt,
                            approvedCount: count,
                        };
                    }
                    return {
                        _id: influencerId,
                        name: contentCreator?.name || 'Unknown Creator',
                        email: contentCreator?.email || 'No email',
                        upiId: contentCreator?.upiId || 'Not provided',
                        profilePicture: contentCreator?.profilePicture,
                        contentId: latest._id,
                        contentType: latest.deliverableType || 'Not specified',
                        platform: latest.platform || 'Not specified',
                        submittedAt: latest.submittedAt,
                        approvedCount: count,
                    };
                })
                .filter(Boolean);

            setApprovedInfluencers(acceptedInfluencers);
        } catch (err) {
            console.error('Error fetching data:', err);
            setError(err.response?.data?.message || 'Error fetching data');
        } finally {
            setLoading(false);
        }
    };

    const handleGenerateQR = async (influencer, amount) => {
        try {
            setQrError(null);
            const response = await api.post('/api/campaigns/payment/generate-qr', {
                creatorId: influencer._id,
                amount: amount,
                campaignId,
            });
            
            setQrDialog({
                open: true,
                influencer,
                amount,
                qrData: response.data.qrDataUrl
            });
        } catch (err) {
            const msg =
                err.response?.data?.message ||
                err.message ||
                'Error generating QR code';
            setQrError(msg);
        }
    };

    const handleCloseQRDialog = () => {
        setQrDialog({
            open: false,
            influencer: null,
            amount: 0,
            qrData: null
        });
    };

    const handleUploadReceipt = (influencer, amount) => {
        setReceiptDialog({
            open: true,
            influencer,
            amount
        });
    };

    const handleCloseReceiptDialog = () => {
        setReceiptDialog({
            open: false,
            influencer: null,
            amount: 0
        });
        setReceiptFile(null);
        setUploadStatus('');
    };

    const handleReceiptChange = (e) => {
        setReceiptFile(e.target.files[0]);
    };

    const handleSubmitReceipt = async () => {
        if (!receiptFile) return;
        
        try {
            setUploadStatus('Uploading and verifying with regex...');
            const formData = new FormData();
            formData.append('receipt', receiptFile);
            formData.append('campaignId', campaignId);
            formData.append('influencerId', receiptDialog.influencer._id);
            formData.append('amount', receiptDialog.amount);
            
            const response = await api.post('/api/payments/upload-receipt', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            });
            
            // Show verification result
            if (response.data.verificationResult) {
                const result = response.data.verificationResult;
                const details = result.extractedDetails || {};
                const amountFound = details.amount && details.amount !== 'Not found' && details.amount !== 'Error';
                const isActuallyVerified = result.recommendation === 'APPROVE' && amountFound;
                if (isActuallyVerified) {
                    setUploadStatus('✅ Payment verified successfully');
                    setTimeout(() => {
                        alert(`Payment verified.\n\nAmount: ${details.amount}\nPayee: ${details.payee}\nUPI ID: ${details.upiId || 'N/A'}\nConfidence: ${result.confidence}%\n\n${result.reason}`);
                    }, 500);
                } else {
                    setUploadStatus(result.recommendation === 'APPROVE' ? '⚠️ Escalated (amount/UPI not clearly found)' : '⚠️ Escalated for admin review');
                    setTimeout(() => {
                        alert(`Payment could not be auto-verified and has been sent to admin for review.\n\nExtracted:\n• Amount: ${details.amount || 'Not found'}\n• Payee: ${details.payee || 'Not found'}\n• UPI ID: ${details.upiId || 'Not found'}\n• Confidence: ${result.confidence}%\n\nReason: ${result.reason}\n\nAn admin will verify manually and the influencer will be notified.`);
                    }, 500);
                }
            }
            
            setTimeout(() => {
                handleCloseReceiptDialog();
                fetchCampaignData(); // Refresh to update payment status
            }, 3000);
        } catch (err) {
            setUploadStatus('Upload failed: ' + (err.response?.data?.message || 'Unknown error'));
        }
    };

    const getPaymentStatus = (influencer) => {
        const id = influencer?._id?.toString?.();
        const payment = campaign?.payments?.find((p) => {
            const pid = (p.creatorId?._id || p.creatorId)?.toString?.();
            return pid && id && pid === id;
        });

        if (payment?.isPaid) {
            return { status: 'paid', label: 'Paid', color: 'success' };
        }
        if (payment?.underAdminReview) {
            return {
                status: 'under_review',
                label: 'Under review',
                color: 'info',
            };
        }
        if (payment?.verifiedByOCR) {
            return { status: 'verified', label: 'Verified', color: 'info' };
        }
        return { status: 'pending', label: 'Pending', color: 'warning' };
    };

    if (loading) {
        return (
            <Container maxWidth="lg" sx={{ py: 4 }}>
                <LinearProgress />
                <Box sx={{ mt: 2, textAlign: 'center' }}>
                    <Typography>Loading payment information...</Typography>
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
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={() => navigate(`/campaigns/${campaignId}/content`)}
                    sx={{ mb: 2 }}
                >
                    Back to Content Management
                </Button>
                
                <Typography variant="h4" component="h1" gutterBottom>
                    Campaign Payments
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
                
                {qrError && (
                    <Alert
                        severity="error"
                        sx={{ mt: 2 }}
                        onClose={() => setQrError(null)}
                    >
                        {qrError}
                    </Alert>
                )}
                {approvedInfluencers.length > 0 && (
                    <Alert severity="info" sx={{ mt: 2 }}>
                        Creators below have at least {campaign?.numberOfDeliverables || 1} approved
                        deliverable(s) and have added the required public YouTube link(s) after approval.
                        You can pay them now; other accepted creators can finish later.
                    </Alert>
                )}
                {approvedInfluencers.length > 0 && allCreatorsFullyApproved && (
                    <Alert severity="success" sx={{ mt: 2 }}>
                        Every <strong>currently accepted</strong> creator has completed deliverables and
                        YouTube links. Pending invitations or applications are separate from this.
                    </Alert>
                )}
                {approvedInfluencers.length === 0 && (
                    <Alert severity="warning" sx={{ mt: 2 }}>
                        No creators are ready for payment yet. Approve their submissions in Content
                        Management, then ensure each adds their public YouTube link from Accepted
                        Campaigns (one link per approved deliverable, where applicable).
                    </Alert>
                )}
            </Box>

            <Grid container spacing={3}>
                <Grid item xs={12} md={8}>
                    <Paper elevation={2} sx={{ p: 3 }}>
                        <Typography variant="h6" gutterBottom>
                            Pending Payments ({approvedInfluencers.length})
                        </Typography>
                        
                        <List>
                            {approvedInfluencers.map((influencer, index) => {
                                const paymentStatus = getPaymentStatus(influencer);
                                const amount = campaign?.budget || 0;
                                
                                return (
                                    <React.Fragment key={influencer._id}>
                                        <ListItem>
                                            <ListItemAvatar>
                                                <Avatar 
                                                    src={influencer.profilePictureUrl}
                                                    sx={{ width: 48, height: 48 }}
                                                >
                                                    {influencer.name?.[0]}
                                                </Avatar>
                                            </ListItemAvatar>
                                            <ListItemText
                                                primary={influencer.name}
                                                secondary={
                                                    <Box>
                                                        <Typography variant="body2" color="text.secondary">
                                                            {influencer.email}
                                                        </Typography>
                                                        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 'bold', color: 'primary.main' }}>
                                                            UPI ID: {influencer.upiId || 'Not provided'}
                                                        </Typography>
                                                        <Typography variant="body2" color="text.secondary">
                                                            Content: {influencer.contentType} on {influencer.platform}
                                                        </Typography>
                                                    </Box>
                                                }
                                            />
                                            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
                                                <Typography variant="h6" color="primary">
                                                    ₹{amount}
                                                </Typography>
                                                <Chip
                                                    label={paymentStatus.label}
                                                    color={paymentStatus.color}
                                                    size="small"
                                                />
                                                <Box sx={{ display: 'flex', gap: 1 }}>
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        startIcon={<QrCodeIcon />}
                                                        onClick={() => handleGenerateQR(influencer, amount)}
                                                        disabled={paymentStatus.status === 'paid'}
                                                    >
                                                        QR Code
                                                    </Button>
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        startIcon={<ReceiptIcon />}
                                                        onClick={() => handleUploadReceipt(influencer, amount)}
                                                        disabled={paymentStatus.status === 'paid'}
                                                    >
                                                        Upload Receipt
                                                    </Button>
                                                </Box>
                                            </Box>
                                        </ListItem>
                                        {index < approvedInfluencers.length - 1 && <Divider />}
                                    </React.Fragment>
                                );
                            })}
                        </List>
                    </Paper>
                </Grid>
                
                <Grid item xs={12} md={4}>
                    <Paper elevation={2} sx={{ p: 3 }}>
                        <Typography variant="h6" gutterBottom>
                            Payment Summary
                        </Typography>
                        
                        <Box sx={{ mb: 2 }}>
                            <Typography variant="body2" color="text.secondary">
                                Total Influencers
                            </Typography>
                            <Typography variant="h4">
                                {approvedInfluencers.length}
                            </Typography>
                        </Box>
                        
                        <Box sx={{ mb: 2 }}>
                            <Typography variant="body2" color="text.secondary">
                                Total Amount
                            </Typography>
                            <Typography variant="h4" color="primary">
                                ₹{(campaign?.budget || 0) * approvedInfluencers.length}
                            </Typography>
                        </Box>
                        
                        <Box sx={{ mb: 2 }}>
                            <Typography variant="body2" color="text.secondary">
                                Paid
                            </Typography>
                            <Typography variant="h4" color="success.main">
                                {approvedInfluencers.filter(influencer => 
                                    getPaymentStatus(influencer).status === 'paid'
                                ).length}
                            </Typography>
                        </Box>
                        
                        <Box sx={{ mb: 2 }}>
                            <Typography variant="body2" color="text.secondary">
                                Pending
                            </Typography>
                            <Typography variant="h4" color="warning.main">
                                {approvedInfluencers.filter(
                                    (influencer) =>
                                        getPaymentStatus(influencer).status === 'pending'
                                ).length}
                            </Typography>
                        </Box>

                        <Box sx={{ mb: 2 }}>
                            <Typography variant="body2" color="text.secondary">
                                Under review
                            </Typography>
                            <Typography variant="h4" color="info.main">
                                {approvedInfluencers.filter(
                                    (influencer) =>
                                        getPaymentStatus(influencer).status === 'under_review'
                                ).length}
                            </Typography>
                        </Box>
                    </Paper>
                </Grid>
            </Grid>

            {/* QR Code Dialog */}
            <Dialog 
                open={qrDialog.open} 
                onClose={handleCloseQRDialog}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>
                    UPI QR Code - {qrDialog.influencer?.name}
                </DialogTitle>
                <DialogContent>
                    <Box sx={{ textAlign: 'center', py: 2 }}>
                        <Typography variant="h6" gutterBottom>
                            Amount: ₹{qrDialog.amount}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                            UPI ID: {qrDialog.influencer?.upiId}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                            Payee: {qrDialog.influencer?.name}
                        </Typography>
                        
                        {qrDialog.qrData && (
                            <Box sx={{ my: 3, display: 'flex', justifyContent: 'center' }}>
                                <QRCodeSVG
                                    value={`upi://pay?pa=${qrDialog.influencer?.upiId?.trim()}&pn=${encodeURIComponent(qrDialog.influencer?.name?.trim())}&am=${qrDialog.amount}&cu=INR&mc=0000&tr=CampaignPayment`}
                                    size={200}
                                    level="M"
                                />
                            </Box>
                        )}
                        
                        <Typography variant="body2" color="text.secondary">
                            Scan this QR code with any UPI app to make the payment
                        </Typography>
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleCloseQRDialog}>Close</Button>
                    <Button 
                        onClick={() => handleUploadReceipt(qrDialog.influencer, qrDialog.amount)}
                        variant="contained"
                        startIcon={<ReceiptIcon />}
                    >
                        Upload Receipt
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Receipt Upload Dialog */}
            <Dialog 
                open={receiptDialog.open} 
                onClose={handleCloseReceiptDialog}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>
                    Upload Payment Receipt - {receiptDialog.influencer?.name}
                </DialogTitle>
                <DialogContent>
                    <Box sx={{ mb: 2 }}>
                        <Typography variant="body1" gutterBottom>
                            Amount: ₹{receiptDialog.amount}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            UPI ID: {receiptDialog.influencer?.upiId}
                        </Typography>
                    </Box>
                    
                    <Box sx={{ mb: 2 }}>
                        <input
                            accept="image/*"
                            type="file"
                            onChange={handleReceiptChange}
                            style={{ marginBottom: '1rem' }}
                        />
                        {receiptFile && (
                            <Typography variant="body2" color="success.main">
                                File selected: {receiptFile.name}
                            </Typography>
                        )}
                    </Box>
                    
                    {uploadStatus && (
                        <Alert severity={uploadStatus.includes('failed') ? 'error' : 'info'} sx={{ mb: 2 }}>
                            {uploadStatus}
                        </Alert>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleCloseReceiptDialog}>Cancel</Button>
                    <Button 
                        onClick={handleSubmitReceipt}
                        variant="contained"
                        disabled={!receiptFile}
                    >
                        Upload Receipt
                    </Button>
                </DialogActions>
            </Dialog>
        </Container>
    );
};

export default CampaignPayment; 