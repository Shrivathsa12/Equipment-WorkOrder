/* 
const cds = require('@sap/cds')

const USERS = {
    'productionUser@company.com': {
        password: 'abc',
        role: 'ProductionUser'
    },
    'planner@company.com': {
        password: 'lmn',
        role: 'MaintenancePlanner'
    },
    'technician@company.com': {
        password: 'pqr',
        role: 'Technician'
    },
    'manager@company.com': {
        password: 'xyz',
        role: 'MaintenanceManager'
    }
}

const BASE = 'http://localhost:4004/odata/v4/equipment-maintenance/'

const HOME = {
    'productionUser@company.com': BASE + 'Equipment',
    'planner@company.com': BASE + 'WorkOrders',
    'technician@company.com': BASE + 'WorkOrders',
    'manager@company.com': BASE + 'WorkOrders'
}

const getUser = req => {
    const m = /(?:^|;\s*)devuser=([^;]+)/.exec(req.headers.cookie || '')
    const u = m && decodeURIComponent(m[1])

    return USERS[u] ? u : 'productionUser@company.com'
}

cds.on('bootstrap', app => {

    if (process.env.NODE_ENV === 'production') return

    console.log('[dev-auth] server.js loaded')

    app.get('/dev-login/:user', (req, res) => {

        const u = req.params.user

        if (!USERS[u]) {
            return res.status(404).send('Unknown user')
        }

        res.setHeader(
            'Set-Cookie',
            `devuser=${encodeURIComponent(u)}; Path=/; Max-Age=31536000; SameSite=Lax`
        )

        console.log(`[dev-auth] switched to ${u}`)

        res.redirect('/.cap/table.html?url=' + encodeURIComponent(HOME[u]))
    })

    app.get('/dev-whoami', (req, res) => {
        const u = getUser(req)

        res.json({
            username: u,
            role: USERS[u].role
        })
    })

    app.use((req, _res, next) => {

        if (!req.headers.authorization && req.url.startsWith('/odata')) {

            const u = getUser(req)
            const password = USERS[u].password

            req.headers.authorization =
                'Basic ' + Buffer.from(`${u}:${password}`).toString('base64')

            console.log(`[dev-auth] ${u} -> ${req.method} ${req.url}`)
        }

        next()
    })
})
 */