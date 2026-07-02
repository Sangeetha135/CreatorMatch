const { simpleVerifyReceipt } = require('./simpleVerification');
const { verifyReceipt } = require('./aiVerification');

/**
 * Hybrid verification: Simple matching first, AI fallback
 */
const hybridVerifyReceipt = async (imagePath, expectedDetails) => {
    try {
        console.log('Starting hybrid verification for:', expectedDetails);
        
        // Step 1: Try simple verification first
        const simpleResult = await simpleVerifyReceipt(imagePath, expectedDetails);
        
        // Step 2: If simple verification has high confidence, use it
        if (simpleResult.confidence >= 80) {
            console.log('Using simple verification (high confidence)');
            return {
                ...simpleResult,
                method: 'simple',
                cost: 'low'
            };
        }
        
        // Step 3: If simple verification has medium confidence, use AI
        if (simpleResult.confidence >= 50) {
            console.log('Using AI verification (medium confidence)');
            try {
                const aiResult = await verifyReceipt(imagePath, expectedDetails);
                return {
                    ...aiResult,
                    method: 'ai',
                    cost: 'medium'
                };
            } catch (aiError) {
                console.log('AI verification failed, using simple result:', aiError.message);
                return {
                    ...simpleResult,
                    method: 'simple_fallback',
                    cost: 'low'
                };
            }
        }
        
        // Step 4: If simple verification has low confidence, escalate
        console.log('Low confidence, escalating to admin');
        return {
            ...simpleResult,
            method: 'escalate',
            cost: 'none'
        };
        
    } catch (error) {
        console.error('Hybrid verification failed:', error);
        throw error;
    }
};

module.exports = {
    hybridVerifyReceipt
}; 