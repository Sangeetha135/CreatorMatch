const Tesseract = require('tesseract.js');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

// Initialize OpenAI client
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Extract text from receipt image using OCR
 */
const extractTextFromReceipt = async (imagePath) => {
    try {
        console.log('Starting OCR extraction for:', imagePath);
        const { data: { text } } = await Tesseract.recognize(imagePath, 'eng');
        console.log('OCR extracted text:', text);
        return text;
    } catch (error) {
        console.error('OCR extraction error:', error);
        throw new Error('Failed to extract text from receipt image');
    }
};

/**
 * Verify payment details using AI
 */
const verifyPaymentDetails = async (extractedText, expectedDetails) => {
    try {
        const prompt = `
        You are a payment verification expert. Analyze the following receipt text and verify if the payment details match the expected details.

        RECEIPT TEXT:
        ${extractedText}

        EXPECTED PAYMENT DETAILS:
        - Payee UPI ID: ${expectedDetails.upiId}
        - Payee Name: ${expectedDetails.payeeName}
        - Amount: ₹${expectedDetails.amount}
        - Campaign: ${expectedDetails.campaignTitle}

        Please analyze the receipt and provide a JSON response with the following structure:
        {
            "isValid": true/false,
            "confidence": 0-100,
            "verificationDetails": {
                "amountMatched": true/false,
                "payeeMatched": true/false,
                "upiIdMatched": true/false,
                "dateValid": true/false
            },
            "extractedDetails": {
                "amount": "extracted amount",
                "payee": "extracted payee name",
                "upiId": "extracted UPI ID",
                "date": "extracted date",
                "transactionId": "extracted transaction ID"
            },
            "reason": "Detailed reason for verification result",
            "recommendation": "APPROVE" or "ESCALATE"
        }

        Focus on:
        1. Amount verification (should match expected amount)
        2. Payee verification (UPI ID or name should match)
        3. Date verification (should be recent)
        4. Transaction completeness
        `;

        const completion = await openai.chat.completions.create({
            model: "gpt-4",
            messages: [
                {
                    role: "system",
                    content: "You are a payment verification expert. Analyze receipts and verify payment details accurately."
                },
                {
                    role: "user",
                    content: prompt
                }
            ],
            temperature: 0.1,
            max_tokens: 1000
        });

        const response = completion.choices[0].message.content;
        console.log('AI verification response:', response);

        // Parse the JSON response
        const verificationResult = JSON.parse(response);
        return verificationResult;
    } catch (error) {
        console.error('AI verification error:', error);
        throw new Error('Failed to verify payment details with AI');
    }
};

/**
 * Main verification function
 */
const verifyReceipt = async (imagePath, expectedDetails) => {
    try {
        console.log('Starting receipt verification for:', expectedDetails);
        
        // Step 1: Extract text from receipt
        const extractedText = await extractTextFromReceipt(imagePath);
        
        // Step 2: Verify with AI
        const verificationResult = await verifyPaymentDetails(extractedText, expectedDetails);
        
        // Step 3: Add metadata
        const finalResult = {
            ...verificationResult,
            extractedText,
            timestamp: new Date(),
            imagePath
        };
        
        console.log('Verification completed:', finalResult);
        return finalResult;
    } catch (error) {
        console.error('Receipt verification failed:', error);
        throw error;
    }
};

module.exports = {
    verifyReceipt,
    extractTextFromReceipt,
    verifyPaymentDetails
}; 