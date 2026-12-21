const { queryMYSQL } = require('../../database')

exports.getAll = activo => {
    const params = []
    let query = `
        SELECT id, nombre, imagen_vertical, imagen_horizontal, activo
        FROM sponsors
        WHERE 1 = 1
    `
    if (activo !== 't') {
        query += ' AND activo = ?'
        params.push(activo)
    }
    query += ' ORDER BY nombre, id'
    return queryMYSQL(query, params)
}

exports.getById = id => queryMYSQL(`
    SELECT id, nombre, imagen_vertical, imagen_horizontal, activo
    FROM sponsors
    WHERE id = ?
`, [id])

exports.insert = sponsor => queryMYSQL(`
    INSERT INTO sponsors (nombre, imagen_vertical, imagen_horizontal, activo)
    VALUES (?, ?, ?, ?)
`, [sponsor.nombre, sponsor.imagen_vertical, sponsor.imagen_horizontal, sponsor.activo])

exports.update = sponsor => queryMYSQL(`
    UPDATE sponsors
    SET nombre = ?, imagen_vertical = ?, imagen_horizontal = ?, activo = ?
    WHERE id = ?
`, [sponsor.nombre, sponsor.imagen_vertical, sponsor.imagen_horizontal, sponsor.activo, sponsor.id])

exports.delete = id => queryMYSQL(`
    DELETE FROM sponsors
    WHERE id = ?
`, [id])
