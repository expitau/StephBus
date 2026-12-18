async function main() {
    await fetch('https://ntfy.sh/steph_bus_093094e27c', {
        method: 'POST', // PUT works too
        body: 'You a good bean!',
        headers: {
            'Click': 'https://docs.google.com/spreadsheets/d/1TbMeTTYuJs13TDdy6szfQKg--vqHrRTSuy7NbTGUdtE/edit?gid=0#gid=0',
            'Title': 'Bus Update',
            'Priority': 'default',
        }
    });
}
main()
