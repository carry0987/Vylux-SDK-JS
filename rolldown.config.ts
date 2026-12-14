import { defineConfig } from 'rolldown';
import { dts } from 'rolldown-plugin-dts';

export default defineConfig([
    {
        input: 'src/index.ts',
        platform: 'node',
        output: [
            { file: 'dist/index.js', format: 'es', codeSplitting: false },
            { file: 'dist/index.cjs', format: 'cjs', codeSplitting: false }
        ]
    },
    {
        input: 'src/index.ts',
        output: [
            { dir: 'dist', format: 'es' },
            { dir: 'dist', format: 'es', entryFileNames: '[name].cjs' }
        ],
        plugins: [dts({ dtsOnly: true })]
    }
]);
