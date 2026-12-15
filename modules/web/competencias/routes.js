const express = require('express')
const router = express.Router()
const controller = require('./controller')

router.get('/web/competencias', controller.getLista)

module.exports = router
