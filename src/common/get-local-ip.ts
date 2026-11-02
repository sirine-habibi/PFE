import * as os from 'os';

export function getLocalIp(): string {
    const interfaces = os.networkInterfaces();

    for (const name of Object.keys(interfaces)) {
        const addresses = interfaces[name];
        if (!addresses) continue;

        for (const addr of addresses) {
            // On veut une IPv4, non-interne (donc pas 127.0.0.1),
            // et pas une adresse liée à des VPN/adaptateurs virtuels courants
            if (
                addr.family === 'IPv4' &&
                !addr.internal &&
                !name.toLowerCase().includes('vethernet') &&
                !name.toLowerCase().includes('vmware') &&
                !name.toLowerCase().includes('virtualbox')
            ) {
                return addr.address;
            }
        }
    }

    return 'localhost'; // fallback si rien trouvé
}