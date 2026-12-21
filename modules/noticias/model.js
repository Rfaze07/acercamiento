const { queryMYSQL } = require("../../database")


exports.execQuery = (query, params) => {
    return queryMYSQL(query, params)
}

exports.getAll = () => {
    return queryMYSQL(`
        SELECT *
        FROM noticias
        ORDER BY fecha DESC, id DESC
    `, [])
}

exports.getById = id => {
    return queryMYSQL(`
        SELECT *
        from noticias
        WHERE id = ?
    `, [id])
}


exports.insert = o => {
    return queryMYSQL(`
        INSERT INTO noticias (titulo, subtitulo, descripcion, fecha, path_foto)
        VALUES (?, ?, ?, NOW(), ?)
    `, [o.titulo, o.subtitulo, o.descripcion, o.path_foto])
}

exports.update = o => {
    return queryMYSQL(`
        UPDATE noticias 
        SET titulo=?, subtitulo=?, descripcion=?, path_foto=?
        WHERE id=?
    `, [o.titulo, o.subtitulo, o.descripcion, o.path_foto, o.id])
}

exports.delete = async id => {
    return queryMYSQL(`
        DELETE FROM noticias 
        WHERE id = ?
    `, [id])
}