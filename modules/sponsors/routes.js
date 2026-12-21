const express = require('express')
const router = express.Router()
const controller = require('./controller')
const { auth, checkAcceso } = require('../../middlewares')

router.get('/sponsors', auth, checkAcceso('c'), controller.getLista)
router.post('/sponsors/getListaAjax', auth, checkAcceso('c'), controller.getListaAjax)
router.post('/sponsors/getByIdAjax', auth, checkAcceso('c'), controller.getByIdAjax)
router.post('/sponsors/alta', auth, checkAcceso('a'), controller.uploadImagenes, controller.postAlta)
router.post('/sponsors/modificar', auth, checkAcceso('m'), controller.uploadImagenes, controller.postModificar)
router.post('/sponsors/eliminar', auth, checkAcceso('b'), controller.postEliminar)

module.exports = router
