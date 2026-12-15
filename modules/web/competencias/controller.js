const filtrosModel = require('../filtros/model')

exports.getLista = async (req, res) => {
    try {
        const filtros = await filtrosModel.getCompetenciasYCategorias()
        res.render('web/competencias/views/index', {
            pagename: "Competencias",
            filtros
        })
    }
    catch (error) {
        console.error(error)
        res.status(500).send('No se pudieron cargar las competencias.')
    }
}
