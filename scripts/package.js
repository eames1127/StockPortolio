/**
 * Builds the client and gathers everything the server needs into stockPortfolio/,
 * ready to copy to the server as one folder.
 *
 * The bundle includes data/portfolio.json and .env, so it holds private data:
 * it is git-ignored, and should be transferred securely and deleted when no longer needed.
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'stockPortfolio');
const clientDist = path.join(root, 'client', 'dist');

const requiredFiles = [
	'package.json',
	'package-lock.json',
	'server/index.js',
	'server/priceService.js',
	'data/performance.js',
	'data/portfolio.json',
];

// The API can take its settings from a process manager instead, so .env is optional.
const optionalFiles = ['.env'];

function run(command) {
	console.log(`> ${command}`);
	execSync(command, { cwd: root, stdio: 'inherit' });
}

function copyFile(relativePath) {
	const destination = path.join(outDir, relativePath);
	fs.mkdirSync(path.dirname(destination), { recursive: true });
	fs.copyFileSync(path.join(root, relativePath), destination);
}

function checkRequiredFiles() {
	const missing = requiredFiles.filter((file) => !fs.existsSync(path.join(root, file)));
	if (missing.length > 0) {
		throw new Error(`Missing required files: ${missing.join(', ')}`);
	}
}

function main() {
	// Check before building so a missing portfolio.json fails fast, not after a long build.
	checkRequiredFiles();

	run('npm ci --prefix client');
	run('npm run build');

	if (!fs.existsSync(path.join(clientDist, 'index.html'))) {
		throw new Error('Client build did not produce client/dist/index.html');
	}

	fs.rmSync(outDir, { recursive: true, force: true });
	fs.mkdirSync(outDir);

	requiredFiles.forEach(copyFile);

	optionalFiles.forEach((file) => {
		if (fs.existsSync(path.join(root, file))) {
			copyFile(file);
		} else {
			console.warn(`Warning: ${file} not found, so it is not in the bundle.`);
		}
	});

	fs.cpSync(clientDist, path.join(outDir, 'public'), { recursive: true });

	console.log(`\nBundle ready in ${path.relative(root, outDir)}/`);
	console.log('It contains private data: transfer it securely and delete old copies.');
	console.log('On the server, run: npm ci --omit=dev && node server/index.js');
	console.log('Point the web server at public/ and forward /api/ to the API port.');
}

try {
	main();
} catch (error) {
	console.error(`Packaging failed: ${error.message}`);
	process.exit(1);
}
