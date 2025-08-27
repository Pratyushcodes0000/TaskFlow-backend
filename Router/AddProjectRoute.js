const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { getAllProject, createProject, getProject, toggleJoinByCode } = require('../controller/ProjectController');

//Routes
router.get('/getAllProject', auth, getAllProject);
router.post('/createProject', auth, createProject);
router.get('/project/:id', auth, getProject);
router.patch('/project/:id/toggle-join', auth, toggleJoinByCode);

module.exports = router;