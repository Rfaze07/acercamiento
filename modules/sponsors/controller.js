const model = require('./model')
const eventos = require('../eventos/controller')
const multer = require('multer')
const sharp = require('sharp')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const tamanioMaximoImagen = 8 * 1024 * 1024
const formatosImagenPermitidos = ['image/jpeg', 'image/png', 'image/webp']
const directorioImagenes = path.join(__dirname, '../../public/img/sponsors')
const uploadImagenesMulter = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: tamanioMaximoImagen, files: 2, fieldSize: 16 * 1024 },
    fileFilter: (req, file, callback) => {
        if (!formatosImagenPermitidos.includes(file.mimetype)) {
            return callback(new Error('Seleccione imágenes PNG, JPG o WebP'))
        }
        return callback(null, true)
    }
}).fields([
    { name: 'imagen_vertical', maxCount: 1 },
    { name: 'imagen_horizontal', maxCount: 1 }
])

const responderError = (res, text, status = 400) => res.status(status).json({
    status: false,
    icon: 'error',
    title: 'Error',
    text
})

exports.uploadImagenes = (req, res, next) => {
    uploadImagenesMulter(req, res, error => {
        if (!error) return next()
        const text = error.code === 'LIMIT_FILE_SIZE'
            ? 'Cada imagen puede ocupar hasta 8 MB'
            : error.code === 'LIMIT_UNEXPECTED_FILE'
                ? 'Cargue una imagen vertical y una horizontal'
                : error.message || 'No se pudieron procesar las imágenes'
        return responderError(res, text, 400)
    })
}

const crearErrorImagen = (code, message) => {
    const error = new Error(message)
    error.code = code
    return error
}

const guardarImagen = async (file, orientacion) => {
    if (!file) return null

    let salida
    try {
        const imagen = sharp(file.buffer, { limitInputPixels: 40000000 })
        const metadata = await imagen.metadata()
        if (!['jpeg', 'png', 'webp'].includes(metadata.format)) {
            throw crearErrorImagen('IMAGEN_INVALIDA', 'El archivo seleccionado no es una imagen PNG, JPG o WebP válida')
        }
        const dimensiones = orientacion === 'vertical'
            ? { width: 720, height: 1080 }
            : { width: 1600, height: 520 }
        salida = await sharp(file.buffer, { limitInputPixels: 40000000 })
            .rotate()
            .resize({ ...dimensiones, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 82 })
            .toBuffer({ resolveWithObject: true })
    } catch (error) {
        if (error.code === 'IMAGEN_INVALIDA') throw error
        throw crearErrorImagen('IMAGEN_INVALIDA', 'El archivo seleccionado no es una imagen PNG, JPG o WebP válida')
    }

    const orientacionValida = orientacion === 'vertical'
        ? salida.info.height > salida.info.width
        : salida.info.width > salida.info.height
    if (!orientacionValida) {
        throw crearErrorImagen('ORIENTACION_INVALIDA', `La imagen ${orientacion} debe tener ese formato`)
    }

    try {
        await fs.promises.mkdir(directorioImagenes, { recursive: true })
    } catch (error) {
        error.code = 'IMAGEN_STORAGE'
        error.message = 'No se pudo preparar la carpeta para guardar las imágenes'
        throw error
    }

    const nombre = `${orientacion}-${crypto.randomBytes(16).toString('hex')}.webp`
    const archivo = path.join(directorioImagenes, nombre)
    try {
        await fs.promises.writeFile(archivo, salida.data, { flag: 'wx' })
    } catch (error) {
        try {
            await fs.promises.unlink(archivo)
        } catch (errorLimpieza) {
            if (errorLimpieza.code !== 'ENOENT') console.error(errorLimpieza)
        }
        error.code = 'IMAGEN_STORAGE'
        error.message = 'No se pudo guardar una de las imágenes en el servidor'
        throw error
    }
    return { archivo, url: `/img/sponsors/${nombre}` }
}

const eliminarImagen = async pathImagen => {
    const prefijo = '/img/sponsors/'
    if (typeof pathImagen !== 'string' || !pathImagen.startsWith(prefijo)) return
    const nombre = pathImagen.slice(prefijo.length)
    if (!nombre || path.basename(nombre) !== nombre) return
    try {
        await fs.promises.unlink(path.join(directorioImagenes, nombre))
    } catch (error) {
        if (error.code !== 'ENOENT') throw error
    }
}

const limpiarImagenesNuevas = async imagenes => {
    for (const imagen of imagenes) {
        if (imagen) await eliminarImagen(imagen.url)
    }
}

const responderErrorImagen = async (res, error, imagenesNuevas) => {
    try {
        await limpiarImagenesNuevas(imagenesNuevas)
    } catch (errorLimpieza) {
        console.error(errorLimpieza)
    }
    if (error.code === 'IMAGEN_INVALIDA' || error.code === 'ORIENTACION_INVALIDA') {
        return responderError(res, error.message, 400)
    }
    if (error.code === 'IMAGEN_STORAGE') {
        console.error(error)
        return responderError(res, error.message, 500)
    }
    console.error(error)
    return responderError(res, 'No se pudo guardar el sponsor', 500)
}

const validarSponsor = body => {
    if (!body || typeof body.nombre !== 'string' || !body.nombre.trim()) return 'Debe ingresar el nombre del sponsor'
    if (body.nombre.trim().length > 100) return 'El nombre no puede superar los 100 caracteres'
    if (body.activo !== undefined && !['0', '1', 0, 1, true, false].includes(body.activo)) {
        return 'El estado del sponsor no es válido'
    }
    return null
}

exports.getLista = (req, res) => {
    res.render('sponsors/views/index', {
        pagename: 'Sponsors',
        permisos: req.session.user.permisos
    })
}

exports.getListaAjax = async (req, res) => {
    try {
        const activo = (req.body || {}).activo || 't'
        if (!['t', '0', '1'].includes(String(activo))) return responderError(res, 'El filtro de estado no es válido')
        const data = await model.getAll(String(activo))
        return res.json({ status: true, data })
    } catch (error) {
        console.error(error)
        return responderError(res, 'No se pudo cargar la lista de sponsors', 500)
    }
}

exports.getByIdAjax = async (req, res) => {
    const id = Number((req.body || {}).id)
    if (!Number.isInteger(id) || id < 1) return responderError(res, 'El sponsor seleccionado no es válido')
    try {
        const data = await model.getById(id)
        if (!data.length) return responderError(res, 'El sponsor solicitado no existe', 404)
        return res.json({ status: true, data: data[0] })
    } catch (error) {
        console.error(error)
        return responderError(res, 'No se pudo cargar el sponsor', 500)
    }
}

exports.postAlta = async (req, res) => {
    const body = req.body || {}
    const errorValidacion = validarSponsor(body)
    if (errorValidacion) return responderError(res, errorValidacion)
    const archivos = req.files || {}
    if (!archivos.imagen_vertical || !archivos.imagen_horizontal) {
        return responderError(res, 'Debe cargar una imagen vertical y otra horizontal')
    }

    const imagenesNuevas = []
    try {
        const imagenVertical = await guardarImagen(archivos.imagen_vertical[0], 'vertical')
        imagenesNuevas.push(imagenVertical)
        const imagenHorizontal = await guardarImagen(archivos.imagen_horizontal[0], 'horizontal')
        imagenesNuevas.push(imagenHorizontal)

        const result = await model.insert({
            nombre: body.nombre.trim(),
            imagen_vertical: imagenVertical.url,
            imagen_horizontal: imagenHorizontal.url,
            activo: body.activo === undefined ? 1 : Number(body.activo)
        })
        if (!result.affectedRows) {
            await limpiarImagenesNuevas(imagenesNuevas)
            return responderError(res, 'No se pudo guardar el sponsor', 500)
        }
        await eventos.insertarEvento({ usuario: req.session.user.id, tabla: 'Sponsors', acc: 'a', registro: result.insertId })
        return res.json({ status: true, icon: 'success', title: 'Éxito', text: 'Sponsor guardado correctamente' })
    } catch (error) {
        return responderErrorImagen(res, error, imagenesNuevas)
    }
}

exports.postModificar = async (req, res) => {
    const body = req.body || {}
    const errorValidacion = validarSponsor(body)
    if (errorValidacion) return responderError(res, errorValidacion)
    const id = Number(body.id)
    if (!Number.isInteger(id) || id < 1) return responderError(res, 'El sponsor seleccionado no es válido')

    const archivos = req.files || {}
    const imagenesNuevas = []
    try {
        const sponsors = await model.getById(id)
        if (!sponsors.length) return responderError(res, 'El sponsor solicitado no existe', 404)
        const existente = sponsors[0]
        const imagenVerticalNueva = archivos.imagen_vertical && await guardarImagen(archivos.imagen_vertical[0], 'vertical')
        if (imagenVerticalNueva) imagenesNuevas.push(imagenVerticalNueva)
        const imagenHorizontalNueva = archivos.imagen_horizontal && await guardarImagen(archivos.imagen_horizontal[0], 'horizontal')
        if (imagenHorizontalNueva) imagenesNuevas.push(imagenHorizontalNueva)
        const imagenVertical = imagenVerticalNueva || { url: existente.imagen_vertical }
        const imagenHorizontal = imagenHorizontalNueva || { url: existente.imagen_horizontal }

        await model.update({
            id,
            nombre: body.nombre.trim(),
            imagen_vertical: imagenVertical.url,
            imagen_horizontal: imagenHorizontal.url,
            activo: Number(body.activo)
        })

        let texto = 'Sponsor modificado correctamente'
        for (const [nueva, anterior] of [
            [imagenVerticalNueva, existente.imagen_vertical],
            [imagenHorizontalNueva, existente.imagen_horizontal]
        ]) {
            if (!nueva || !anterior) continue
            try {
                await eliminarImagen(anterior)
            } catch (errorLimpieza) {
                console.error(errorLimpieza)
                texto += ', pero no se pudo eliminar una imagen anterior'
                break
            }
        }
        await eventos.insertarEvento({ usuario: req.session.user.id, tabla: 'Sponsors', acc: 'm', registro: id })
        return res.json({
            status: true,
            icon: texto.includes('pero') ? 'warning' : 'success',
            title: 'Éxito',
            text: texto
        })
    } catch (error) {
        return responderErrorImagen(res, error, imagenesNuevas)
    }
}

exports.postEliminar = async (req, res) => {
    const id = Number((req.body || {}).id)
    if (!Number.isInteger(id) || id < 1) return responderError(res, 'El sponsor seleccionado no es válido')
    try {
        const sponsors = await model.getById(id)
        if (!sponsors.length) return responderError(res, 'El sponsor solicitado no existe', 404)
        const result = await model.delete(id)
        if (!result.affectedRows) return responderError(res, 'No se pudo eliminar el sponsor', 500)

        let texto = 'Sponsor eliminado correctamente'
        for (const imagen of [sponsors[0].imagen_vertical, sponsors[0].imagen_horizontal]) {
            try {
                await eliminarImagen(imagen)
            } catch (errorLimpieza) {
                console.error(errorLimpieza)
                texto += ', pero no se pudo eliminar una imagen'
                break
            }
        }
        await eventos.insertarEvento({ usuario: req.session.user.id, tabla: 'Sponsors', acc: 'b', registro: id })
        return res.json({
            status: true,
            icon: texto.includes('pero') ? 'warning' : 'success',
            title: 'Éxito',
            text: texto
        })
    } catch (error) {
        console.error(error)
        return responderError(res, 'No se pudo eliminar el sponsor', 500)
    }
}
