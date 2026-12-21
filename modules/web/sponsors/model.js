const { queryMYSQL } = require('../../../database')

const rutaImagenValida = ruta => typeof ruta === 'string' &&
    /^\/img\/sponsors\/(?:vertical|horizontal)-[a-f0-9]{32}\.webp$/i.test(ruta)

exports.getActivos = async () => (await queryMYSQL(`
    SELECT imagen_vertical, imagen_horizontal
    FROM sponsors
    WHERE activo = 1
    ORDER BY id
`, [])).filter(sponsor =>
    rutaImagenValida(sponsor.imagen_vertical) &&
    rutaImagenValida(sponsor.imagen_horizontal)
)
