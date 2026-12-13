const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const eventService = require('../services/eventService');

const router = express.Router();

router.get('/search', (req, res, next) => {
  try {
    const events = eventService.searchUpcomingEvents(req.query);
    res.status(200).json(events);
  } catch (err) {
    next(err);
  }
});

router.get('/', (req, res, next) => {
  try {
    const events = eventService.getUpcomingEvents();
    res.status(200).json(events);
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, requireAdmin, (req, res, next) => {
  try {
    const event = eventService.createEvent(req.body);
    res.status(201).json(event);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, requireAdmin, (req, res, next) => {
  try {
    const updated = eventService.updateEvent(req.params.id, req.body);
    res.status(200).json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, requireAdmin, (req, res, next) => {
  try {
    const result = eventService.deleteEvent(req.params.id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
