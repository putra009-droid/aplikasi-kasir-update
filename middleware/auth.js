const jwt = require('jsonwebtoken');
const { User } = require('../models');

const auth = async (req, res, next) => {
  try {
    console.log('🔐 Auth middleware called for:', req.path);
    console.log('📋 Authorization header:', req.header('Authorization'));
    
    const authHeader = req.header('Authorization');
    if (!authHeader) {
      console.log('❌ No Authorization header');
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.'
      });
    }

    // Cek format Bearer token
    if (!authHeader.startsWith('Bearer ')) {
      console.log('❌ Invalid token format. Should start with "Bearer "');
      return res.status(401).json({
        success: false,
        message: 'Invalid token format. Use: Bearer <token>'
      });
    }

    const token = authHeader.replace('Bearer ', '');
    console.log('🔑 Token extracted, length:', token.length);
    
    // Debug JWT_SECRET
    if (!process.env.JWT_SECRET) {
      console.error('🚨 JWT_SECRET is undefined in environment!');
      return res.status(500).json({
        success: false,
        message: 'Server configuration error'
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log('✅ Token decoded, user id:', decoded.id);
    
    // Cari user
    const user = await User.findByPk(decoded.id);
    if (!user) {
      console.log('❌ User not found for id:', decoded.id);
      return res.status(401).json({
        success: false,
        message: 'Token invalid - user not found'
      });
    }

    console.log('✅ User found:', user.email, 'Role:', user.role);
    req.user = user;
    next();
  } catch (error) {
    console.error('🔐 Auth Error:', error.name, '-', error.message);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired'
      });
    }
    
    if (error.name === 'SequelizeConnectionError') {
      return res.status(500).json({
        success: false,
        message: 'Database connection error'
      });
    }
    
    res.status(401).json({
      success: false,
      message: 'Authentication failed'
    });
  }
};

const adminAuth = async (req, res, next) => {
  try {
    console.log('👑 Admin auth check for user:', req.user?.email);
    
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    if (req.user.role !== 'admin') {
      console.log('❌ Admin access denied for:', req.user.email);
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin role required.'
      });
    }
    
    console.log('✅ Admin access granted for:', req.user.email);
    next();
  } catch (error) {
    console.error('Admin auth error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error in admin auth'
    });
  }
};

module.exports = { auth, adminAuth };