const sanitizeHtml = require('sanitize-html')

const opciones = {
    allowedTags: [
        'a', 'b', 'blockquote', 'br', 'del', 'div', 'em', 'h1', 'h2', 'h3',
        'h4', 'h5', 'h6', 'hr', 'i', 'li', 'ol', 'p', 's', 'span', 'strong',
        'sub', 'sup', 'u', 'ul'
    ],
    allowedAttributes: {
        '*': ['style'],
        a: ['href', 'target', 'rel']
    },
    allowedStyles: {
        '*': {
            'text-align': [/^(left|right|center|justify)$/],
            color: [/^#[\da-f]{3}(?:[\da-f]{3})?$/i],
            'font-size': [/^\d+(?:\.\d+)?(?:px|em|rem|%)$/]
        }
    },
    transformTags: {
        a: (tagName, attributes) => ({
            tagName,
            attribs: { ...attributes, rel: 'noopener noreferrer' }
        })
    }
}

module.exports = descripcion => sanitizeHtml(
    typeof descripcion === 'string' ? descripcion : '',
    opciones
)
