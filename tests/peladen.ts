// Menyajikan setiap situs uji di porta sendiri. Berkas dibaca saat diminta, jadi boleh menyala sebelum dibangun.
import { serve } from '../skrip/sajikan.ts'
import { SITES, siteDir, type Site } from './bahan.ts'

for (const name of Object.keys(SITES) as Site[]) await serve(siteDir(name), SITES[name].port)
