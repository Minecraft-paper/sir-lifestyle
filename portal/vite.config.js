import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({plugins:[react()],base:'/merchant-portal/',build:{outDir:'../dist/merchant-portal',emptyOutDir:true}});
