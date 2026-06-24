const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const https = require('https');

// Paths
const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const distProdDir = path.join(rootDir, 'dist-prod');
const cscPath = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
let isccPath = 'C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe';
const userLocalInno = path.join(process.env.LOCALAPPDATA || 'C:\\Users\\diego\\AppData\\Local', 'Programs', 'Inno Setup 6', 'ISCC.exe');
if (fs.existsSync(userLocalInno)) {
    isccPath = userLocalInno;
}
const innoInstallerUrl = 'https://files.jrsoftware.org/is/6/innosetup-6.3.3.exe';
const innoInstallerName = 'innosetup-setup.exe';

function log(step, message) {
    console.log(`\n==================================================`);
    console.log(`[PASSO ${step}] ${message}`);
    console.log(`==================================================`);
}

// Helper to copy directory recursively
function copyDirSync(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    let entries = fs.readdirSync(src, { withFileTypes: true });
    for (let entry of entries) {
        let srcPath = path.join(src, entry.name);
        let destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDirSync(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}

// Download Helper with Redirects Support
function download(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        https.get(url, (response) => {
            if (response.statusCode === 301 || response.statusCode === 302) {
                download(response.headers.location, dest).then(resolve).catch(reject);
                return;
            }
            if (response.statusCode !== 200) {
                reject(new Error(`Failed to download: Status Code ${response.statusCode}`));
                return;
            }
            response.pipe(file);
            file.on('finish', () => {
                file.close(() => resolve());
            });
        }).on('error', (err) => {
            fs.unlink(dest, () => {});
            reject(err);
        });
    });
}

async function run() {
    try {
        // 1. Clean previous directories
        log('1', 'Limpando diretórios anteriores...');
        if (fs.existsSync(distProdDir)) {
            fs.rmSync(distProdDir, { recursive: true, force: true });
        }
        if (fs.existsSync(distDir)) {
            fs.rmSync(distDir, { recursive: true, force: true });
        }
        console.log('Pastas limpas com sucesso.');

        // 2. Build Frontend & Backend
        log('2', 'Compilando frontend (Vite) e backend (esbuild)...');
        execSync('npm.cmd run build', { stdio: 'inherit' });
        
        // Re-bundle backend with vite/better-sqlite3 marked as external
        console.log('Re-empacotando backend com dependências marcadas...');
        execSync('npx.cmd esbuild server.ts --bundle --platform=node --format=cjs --external:better-sqlite3 --external:vite --sourcemap --outfile=dist/server.cjs', { stdio: 'inherit' });

        // 3. Create dist-prod layout
        log('3', 'Criando estrutura da pasta de distribuição portable (dist-prod)...');
        fs.mkdirSync(path.join(distProdDir, 'bin'), { recursive: true });
        fs.mkdirSync(path.join(distProdDir, 'dist'), { recursive: true });
        fs.mkdirSync(path.join(distProdDir, 'data'), { recursive: true });
        console.log('Estrutura de pastas criada.');

        // 4. Copy Node Runtime & Assets
        log('4', 'Copiando executável do Node.js e arquivos estáticos...');
        // Copy node.exe
        const nodeSrc = 'C:\\Program Files\\nodejs\\node.exe';
        if (fs.existsSync(nodeSrc)) {
            fs.copyFileSync(nodeSrc, path.join(distProdDir, 'bin', 'node.exe'));
            console.log('Node.exe copiado com sucesso.');
        } else {
            throw new Error(`Node.exe original não encontrado em ${nodeSrc}`);
        }

        // Copy dist folder contents
        copyDirSync(distDir, path.join(distProdDir, 'dist'));
        console.log('Arquivos compilados do app copiados.');

        // Copy initial data db.json
        if (fs.existsSync(path.join(rootDir, 'data', 'db.json'))) {
            fs.copyFileSync(path.join(rootDir, 'data', 'db.json'), path.join(distProdDir, 'data', 'db.json'));
            console.log('Banco de dados inicial db.json copiado.');
        }

        // 5. Install production dependencies in dist-prod
        log('5', 'Instalando dependências de produção (better-sqlite3, express)...');
        // Create temporary package.json in dist-prod
        const prodPackageJson = {
            name: "futebol-dos-bravos-prod",
            version: "1.0.0",
            private: true,
            dependencies: {
                "better-sqlite3": "^12.11.1",
                "express": "^4.21.2"
            }
        };
        fs.writeFileSync(
            path.join(distProdDir, 'package.json'), 
            JSON.stringify(prodPackageJson, null, 2), 
            'utf-8'
        );

        console.log('Instalando pacotes no dist-prod via npm...');
        execSync('npm.cmd install --omit=dev', { cwd: distProdDir, stdio: 'inherit' });
        
        // Remove package.json and package-lock.json from dist-prod to keep it clean
        fs.unlinkSync(path.join(distProdDir, 'package.json'));
        if (fs.existsSync(path.join(distProdDir, 'package-lock.json'))) {
            fs.unlinkSync(path.join(distProdDir, 'package-lock.json'));
        }

        // 6. Compile C# Launcher
        log('6', 'Compilando o Launcher C# em segundo plano (FutebolDosBravos.exe)...');
        if (fs.existsSync(cscPath)) {
            // Generate bola.ico dynamically from public/bola.png
            const pngPath = path.join(rootDir, 'public', 'bola.png');
            const icoPath = path.join(rootDir, 'bola.ico');
            console.log('Gerando bola.ico a partir de public/bola.png...');
            
            const pngBuffer = fs.readFileSync(pngPath);
            const size = pngBuffer.length;
            const header = Buffer.alloc(22);
            header.writeUInt16LE(0, 0);
            header.writeUInt16LE(1, 2);
            header.writeUInt16LE(1, 4);
            header.writeUInt8(0, 6);
            header.writeUInt8(0, 7);
            header.writeUInt8(0, 8);
            header.writeUInt8(0, 9);
            header.writeUInt16LE(1, 10);
            header.writeUInt16LE(32, 12);
            header.writeUInt32LE(size, 14);
            header.writeUInt32LE(22, 18);
            fs.writeFileSync(icoPath, Buffer.concat([header, pngBuffer]));

            const compileCmd = `"${cscPath}" /target:winexe /win32icon:"${icoPath}" /out:"${path.join(distProdDir, 'FutebolDosBravos.exe')}" "${path.join(rootDir, 'FutebolBravosLauncher.cs')}"`;
            console.log('Executando csc.exe...');
            execSync(compileCmd, { stdio: 'inherit' });
            console.log('FutebolDosBravos.exe compilado com sucesso!');
        } else {
            throw new Error(`Compilador C# csc.exe não encontrado em ${cscPath}`);
        }

        // 7. Check / Download Inno Setup
        log('7', 'Verificando/Baixando o compilador de instalador (Inno Setup)...');
        let needToInstallInno = !fs.existsSync(isccPath);
        if (needToInstallInno) {
            console.log('Inno Setup não encontrado. Baixando...');
            const setupPath = path.join(rootDir, innoInstallerName);
            if (!fs.existsSync(setupPath)) {
                await download(innoInstallerUrl, setupPath);
                console.log('Download concluído.');
            }
            console.log('Instalando Inno Setup silenciosamente...');
            execSync(`"${setupPath}" /VERYSILENT /SUPPRESSMSGBOXES /NORESTART`, { stdio: 'inherit' });
            console.log('Inno Setup instalado com sucesso.');
            // Delete installer to keep dir clean
            fs.unlinkSync(setupPath);
        } else {
            console.log('Inno Setup já está instalado.');
        }

        // 8. Compile Installer
        log('8', 'Compilando o instalador final (FutebolDosBravosSetup.exe)...');
        if (fs.existsSync(isccPath)) {
            const installerScript = path.join(rootDir, 'installer.iss');
            execSync(`"${isccPath}" "${installerScript}"`, { stdio: 'inherit' });
            console.log('==================================================');
            console.log('SUCESSO! O instalador foi compilado na pasta root.');
            console.log('Instalador: FutebolDosBravosSetup.exe');
            console.log('==================================================');
        } else {
            throw new Error(`Inno Setup Compiler (ISCC.exe) não encontrado em ${isccPath}`);
        }

    } catch (error) {
        console.error('\n❌ ERRO NO PROCESSO DE COMPILAÇÃO E EMPACOTAMENTO:', error);
        process.exit(1);
    }
}

run();
