const adminAuth = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized',
    });
  }

  if (req.user.role !== 'admin' && req.user.role !== 'department_officer') {
    return res.status(403).json({
      success: false,
      message: 'Access denied — admin or officer role required',
    });
  }

  next();
};

const adminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized',
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied — admin role required',
    });
  }

  next();
};

module.exports = { adminAuth, adminOnly };
