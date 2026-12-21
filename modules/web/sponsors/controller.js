const model = require('./model')

exports.getActivos = async (req, res) => {
    try {
        const data = (await model.getActivos()).filter(sponsor =>
            typeof sponsor.imagen_vertical === 'string' &&
            sponsor.imagen_vertical.startsWith('/img/sponsors/') &&
            typeof sponsor.imagen_horizontal === 'string' &&
            sponsor.imagen_horizontal.startsWith('/img/sponsors/')
        )
        return res.json({
            status: true,
            data: data.map(({ imagen_vertical, imagen_horizontal }) => ({
                imagen_vertical,
                imagen_horizontal
            }))
        })
    } catch (error) {
        console.error(error)
        return res.status(500).json({ status: false, text: 'No se pudieron cargar los sponsors' })
    }
}
