const model = require('./model')
const sponsorsModel = require('../sponsors/model')

exports.getLista = async (req, res) => {
    try {
        const sponsorsPromise = sponsorsModel.getActivos().catch(error => {
            console.error('No se pudieron cargar los sponsors de la portada:', error)
            return []
        })
        const [resumenRows, partidosEnVivo, ultimosPartidos, proximosPartidos, ultimasNoticias, sponsors] = await Promise.all([
            model.getResumen(),
            model.getPartidosEnVivo(),
            model.getUltimosPartidos(),
            model.getProximosPartidos(),
            model.getUltimasNoticias(),
            sponsorsPromise
        ])
        const prepararPartidos = partidos => partidos.map(partido => {
            const [anio, mes, dia] = String(partido.fechaPartido).split('-')
            partido.fechaFormateada = `${dia}/${mes}/${anio}`
            partido.horaFormateada = partido.horaPartido
            partido.periodoActual = Number(partido.periodoActual) || 1
            partido.competencia = [partido.tipoCompetencia, partido.torneo, partido.temporada, partido.categoria, partido.fase]
                .filter(Boolean)
                .join(' · ')
            return partido
        })
        res.render('web/index/views/index', {
            pagename: "Inicio",
            resumen: resumenRows[0],
            partidosEnVivo: prepararPartidos(partidosEnVivo),
            ultimosPartidos: prepararPartidos(ultimosPartidos),
            proximosPartidos: prepararPartidos(proximosPartidos),
            sponsors,
            ultimasNoticias: ultimasNoticias.map(noticia => {
                const [anio, mes, dia] = String(noticia.fecha).split('-')
                return {
                    ...noticia,
                    fechaFormateada: `${dia}/${mes}/${anio}`,
                    path_foto: typeof noticia.path_foto === 'string' && noticia.path_foto.startsWith('/img/noticias/')
                        ? noticia.path_foto
                        : null
                }
            })
        })
    }
    catch (error) {
        console.error(error)
        res.status(500).send('No se pudo cargar la información del sitio.')
    }
}