import React, { useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
} from "@mui/material";

/**
 * @param {boolean} open
 * @param {() => void} onClose
 * @param {string|null} pdfBlobUrl object URL from URL.createObjectURL(blob)
 * @param {string} [title]
 */
const ContractPreviewModal = ({ open, onClose, pdfBlobUrl, title = "Agreement preview" }) => {
  useEffect(() => {
    return () => {
      if (pdfBlobUrl) {
        URL.revokeObjectURL(pdfBlobUrl);
      }
    };
  }, [pdfBlobUrl]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth scroll="paper">
      <DialogTitle>{title}</DialogTitle>
      <Typography variant="body2" color="text.secondary" sx={{ px: 3, pb: 1 }}>
        Read the full agreement below. This is a preview; the final PDF is generated when you sign.
      </Typography>
      <DialogContent sx={{ height: "70vh", p: 0, bgcolor: "grey.100" }}>
        {pdfBlobUrl ? (
          <Box component="iframe" title="Contract preview" src={pdfBlobUrl} sx={{ width: "100%", height: "100%", border: 0 }} />
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ContractPreviewModal;
