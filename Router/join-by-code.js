const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { joinByCode } = require('../controller/ProjectController');

// Route to join a project using a join code
router.post('/join-by-code', auth, joinByCode);

module.exports = router;