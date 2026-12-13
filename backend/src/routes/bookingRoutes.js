const express = require('express');
const { authenticate } = require('../middleware/auth');
const bookingService = require('../services/bookingService');

const router = express.Router();

router.get('/me', authenticate, (req, res, next) => {
  try {
    const bookings = bookingService.getUserBookings(req.user.id);
    res.status(200).json(bookings);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', authenticate, (req, res, next) => {
  try {
    const booking = bookingService.cancelBooking(req.user.id, req.params.id);
    res.status(200).json(booking);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
