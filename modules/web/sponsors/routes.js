const express = require('express')
const router = express.Router()
const controller = require('./controller')

router.get('/web/sponsors/activos', controller.getActivos)

module.exports = router
