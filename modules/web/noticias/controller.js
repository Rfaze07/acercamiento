const model = require('./model')
const sponsorsModel = require('../sponsors/model')
const sanitizarDescripcion = require('../../noticias/sanitizarDescripcion')

exports.getLista = async (req, res) => {
    try {
        let sponsors = []
        try {
            sponsors = await sponsorsModel.getActivos()
        } catch (error) {
            console.error('No se pudieron cargar los sponsors de noticias:', error)
        }
        res.render('web/noticias/views/index', {
            pagename: "Noticias",
            sponsors
        })
    }
    catch (error) {
        console.log(error)
        res.redirect('/inicio')
    }
}

exports.getListaAjax = async (req, res) => {
    try {
        const data = (await model.getAll()).map(noticia => ({
            ...noticia,
            descripcion: sanitizarDescripcion(noticia.descripcion)
        }))
        res.json({ status: true, data })
    }
    catch (error) {
        console.error(error)
        return res.status(500).json({ status: false, text: "Hubo un error al procesar la solicitud" })
    }
}