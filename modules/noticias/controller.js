const model = require('./model')
const sanitizarDescripcion = require('./sanitizarDescripcion')
const eventos = require("../eventos/controller")
const multer = require('multer')
const sharp = require('sharp')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const tamanioMaximoImagen = 8 * 1024 * 1024
const formatosImagenPermitidos = ['image/jpeg', 'image/png', 'image/webp']
const directorioImagenes = path.join(__dirname, '../../public/img/noticias')
const uploadImagenMulter = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: tamanioMaximoImagen, files: 1, fieldSize: 64 * 1024 },
    fileFilter: (req, file, callback) => {
        if (!formatosImagenPermitidos.includes(file.mimetype)) {
            return callback(new Error('Seleccione una imagen PNG, JPG o WebP'))
        }
        return callback(null, true)
    }
}).single('imagen')

exports.uploadImagen = (req, res, next) => {
    uploadImagenMulter(req, res, error => {
        if (!error) return next()
        const text = error.code === 'LIMIT_FILE_SIZE'
            ? 'La imagen no puede superar los 8 MB'
            : error.code === 'LIMIT_UNEXPECTED_FILE'
                ? 'Solo puede cargar una imagen por noticia'
                : error.message || 'No se pudo procesar la imagen'
        return res.status(400).json({ status: false, icon: 'error', title: 'Error', text })
    })
}

const crearErrorImagen = (code, message) => {
    const error = new Error(message)
    error.code = code
    return error
}

const guardarImagen = async file => {
    if (!file) return null

    let imagenProcesada
    try {
        const imagen = sharp(file.buffer, { limitInputPixels: 40000000 })
        const metadata = await imagen.metadata()
        if (!['jpeg', 'png', 'webp'].includes(metadata.format)) {
            throw crearErrorImagen('IMAGEN_INVALIDA', 'El archivo seleccionado no es una imagen PNG, JPG o WebP válida')
        }
        imagenProcesada = await sharp(file.buffer, { limitInputPixels: 40000000 })
            .rotate()
            .resize({ width: 1600, height: 1200, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 82 })
            .toBuffer()
    } catch (error) {
        if (error.code === 'IMAGEN_INVALIDA') throw error
        throw crearErrorImagen('IMAGEN_INVALIDA', 'El archivo seleccionado no es una imagen PNG, JPG o WebP válida')
    }

    try {
        await fs.promises.mkdir(directorioImagenes, { recursive: true })
    } catch (error) {
        error.code = 'IMAGEN_STORAGE'
        error.message = 'No se pudo preparar la carpeta para guardar la imagen'
        throw error
    }

    const nombre = `${crypto.randomBytes(16).toString('hex')}.webp`
    const archivo = path.join(directorioImagenes, nombre)
    try {
        await fs.promises.writeFile(archivo, imagenProcesada, { flag: 'wx' })
    } catch (error) {
        try {
            await fs.promises.unlink(archivo)
        } catch (errorLimpieza) {
            if (errorLimpieza.code !== 'ENOENT') console.error(errorLimpieza)
        }
        error.code = 'IMAGEN_STORAGE'
        error.message = 'No se pudo guardar la imagen en el servidor'
        throw error
    }
    return { archivo, url: `/img/noticias/${nombre}` }
}

const eliminarImagen = async pathFoto => {
    const prefijo = '/img/noticias/'
    if (typeof pathFoto !== 'string' || !pathFoto.startsWith(prefijo)) return
    const nombre = pathFoto.slice(prefijo.length)
    if (!nombre || path.basename(nombre) !== nombre) return
    try {
        await fs.promises.unlink(path.join(directorioImagenes, nombre))
    } catch (error) {
        if (error.code !== 'ENOENT') throw error
    }
}

const responderErrorImagen = (res, error) => {
    if (error.code === 'IMAGEN_INVALIDA') {
        return res.status(400).json({ status: false, icon: 'error', title: 'Error', text: error.message })
    }
    if (error.code === 'IMAGEN_STORAGE') {
        console.error(error)
        return res.status(500).json({ status: false, icon: 'error', title: 'Error', text: error.message })
    }
    console.error(error)
    return res.status(500).json({ status: false, icon: 'error', title: 'Error', text: 'Hubo un error al procesar la solicitud' })
}

const validarNoticia = body => {
    const titulo = typeof body.titulo === 'string' ? body.titulo.trim() : ''
    const subtitulo = typeof body.subtitulo === 'string' ? body.subtitulo.trim() : ''
    const descripcion = sanitizarDescripcion(body.descripcion)
    const textoDescripcion = descripcion
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;|&#160;/gi, '')
        .trim()
    if (!titulo) return { error: 'El título es obligatorio' }
    if (!subtitulo) return { error: 'El subtítulo es obligatorio' }
    if (!textoDescripcion) return { error: 'La descripción es obligatoria' }
    return { noticia: { titulo, subtitulo, descripcion } }
}

exports.getLista = async (req, res) => {
    try {
        res.render('noticias/views/index', {
            pagename: "Noticias",
            permisos: req.session.user.permisos
        })
    }
    catch (error) {
        console.log(error)
        res.redirect('/inicio')
    }
}

exports.getListaAjax = async (req, res) => {
    try {
        let data = await model.getAll()
        if(!data.length) return res.json({ status: false, icon:"warning", title: "Alerta", text: "No existen registros cargados" })
        res.json({ status: true, data })
    } catch (error) {
        console.log(error)
        return res.json({ status: false, con:"", title: "Error", text: "Hubo un error al procesar la solicitud" })
    }
}

exports.getByIdAjax = async (req, res) => {
    try {
        let id = req.body.id
        let data = await model.getById(id)
        return res.json({ status: true, data })
    } catch (error) {
        console.log(error)
        return res.json({ status: false, type: 'error', text: 'Error del servidor' })
    }
}

exports.alta = async (req, res) => {
    let imagenGenerada = null
    let noticiaGuardada = false
    try {
        const validacion = validarNoticia(req.body || {})
        if (validacion.error) {
            return res.status(400).json({ status: false, icon: 'warning', title: 'Datos incompletos', text: validacion.error })
        }

        imagenGenerada = await guardarImagen(req.file)
        const result = await model.insert({
            ...validacion.noticia,
            path_foto: imagenGenerada ? imagenGenerada.url : null
        })
        if (!result.affectedRows) {
            await eliminarImagen(imagenGenerada && imagenGenerada.url)
            imagenGenerada = null
            return res.status(500).json({ status: false, icon: 'error', title: 'Error', text: 'No se pudo guardar la noticia' })
        }
        noticiaGuardada = true
        await eventos.insertarEvento({ usuario: req.session.user.id, tabla: "Noticias", acc: "a", registro: result.insertId })
        return res.json({ status: true, icon: 'success', title: 'Éxito', text: 'Noticia dada de alta correctamente' })
    } catch (error) {
        if (imagenGenerada && !noticiaGuardada) {
            try {
                await eliminarImagen(imagenGenerada.url)
            } catch (errorLimpieza) {
                console.error(errorLimpieza)
            }
        }
        return responderErrorImagen(res, error)
    }
}

exports.modificar = async (req, res) => {
    let imagenGenerada = null
    let noticiaGuardada = false
    try {
        const validacion = validarNoticia(req.body || {})
        if (validacion.error) {
            return res.status(400).json({ status: false, icon: 'warning', title: 'Datos incompletos', text: validacion.error })
        }
        const id = Number(req.body.id)
        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({ status: false, icon: 'error', title: 'Error', text: 'La noticia seleccionada no es válida' })
        }
        const noticiaExistente = await model.getById(id)
        if (!noticiaExistente.length) {
            return res.status(404).json({ status: false, icon: 'error', title: 'Error', text: 'La noticia no existe' })
        }

        const quitarImagen = req.body.quitar_imagen === '1'
        imagenGenerada = await guardarImagen(req.file)
        await model.update({
            ...validacion.noticia,
            path_foto: imagenGenerada ? imagenGenerada.url : quitarImagen ? null : noticiaExistente[0].path_foto,
            id
        })
        noticiaGuardada = true
        let texto = 'Noticia modificada correctamente'
        if ((imagenGenerada || quitarImagen) && noticiaExistente[0].path_foto) {
            try {
                await eliminarImagen(noticiaExistente[0].path_foto)
            } catch (errorLimpieza) {
                console.error(errorLimpieza)
                texto += ', pero no se pudo eliminar la imagen anterior'
            }
        }
        await eventos.insertarEvento({ usuario: req.session.user.id, tabla: "Noticias", acc: "m", registro: id })
        return res.json({ status: true, icon: texto.includes('pero') ? 'warning' : 'success', title: 'Éxito', text: texto })
    } catch (error) {
        if (imagenGenerada && !noticiaGuardada) {
            try {
                await eliminarImagen(imagenGenerada.url)
            } catch (errorLimpieza) {
                console.error(errorLimpieza)
            }
        }
        return responderErrorImagen(res, error)
    }
}

exports.eliminar = async (req, res) => {
    try {
        let id = req.body.id
        let noticia = await model.getById(id)
        if (!noticia.length) {
            return res.status(404).json({ status: false, icon: 'error', title: 'Error', text: 'Noticia no encontrada' })
        }
        let result = await model.delete(id)
        if (!result.affectedRows) {
            return res.status(500).json({ status: false, icon: 'error', title: 'Error', text: 'No se pudo eliminar la noticia' })
        }
        let text = 'Noticia eliminada correctamente'
        try {
            await eliminarImagen(noticia[0].path_foto)
        } catch (errorLimpieza) {
            console.error(errorLimpieza)
            text += ', pero no se pudo eliminar la imagen'
        }
        await eventos.insertarEvento({ usuario: req.session.user.id, tabla: "Noticias", acc: "b", registro: id })
        return res.json({ status: true, icon: text.includes('pero') ? 'warning' : 'success', title: 'Éxito', text })
    }
    catch (error) {
        return responderErrorImagen(res, error)
    }
}