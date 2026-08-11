const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const historyController = require('../controllers/historyController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/profile', userController.getProfile);
router.put('/profile', userController.updateProfile);

router.get('/history', historyController.getHistory);
router.delete('/history', historyController.clearHistory);
router.delete('/history/:id', historyController.deleteHistoryEntry);

module.exports = router;
