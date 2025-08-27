const { OAuth2Client } = require('google-auth-library');
const User = require('../Model/User');
const jwt = require('jsonwebtoken');
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const auth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: "No token provided"
            });
        }

        const token = authHeader.split(' ')[1];
        
        try {
            // First try to verify as a Google token
            const ticket = await client.verifyIdToken({
                idToken: token,
                audience: process.env.GOOGLE_CLIENT_ID
            });

            const payload = ticket.getPayload();
            
            // Find user in database
            const user = await User.findOne({ email: payload.email });
            
            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: "User not found"
                });
            }

            // Attach user to request object
            req.user = user;
            next();
        } catch (googleError) {
            // If Google verification fails, try regular JWT
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                const user = await User.findById(decoded.userId);
                
                if (!user) {
                    return res.status(401).json({
                        success: false,
                        message: "User not found"
                    });
                }

                req.user = user;
                next();
            } catch (jwtError) {
                console.error('JWT verification failed:', jwtError);
                return res.status(401).json({
                    success: false,
                    message: "Invalid token"
                });
            }
        }
    } catch (error) {
        console.error('Auth middleware error:', error);
        return res.status(401).json({
            success: false,
            message: "Invalid token"
        });
    }
};

module.exports = auth;
