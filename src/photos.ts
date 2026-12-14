import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Guarda uma foto escolhida na galeria de um jeito que sobreviva ao app ser fechado.
 * - Celular: copia para a pasta de documentos do app (o sistema não apaga).
 * - Web: o seletor devolve um endereço temporário (blob:), então reduzimos a foto
 *   e guardamos como texto (data URL) junto com os outros dados.
 */
export async function persistPhoto(uri: string): Promise<string> {
  if (Platform.OS === 'web') return shrinkOnWeb(uri);
  const dir = new Directory(Paths.document, 'trabalhos');
  dir.create({ idempotent: true, intermediates: true });
  const ext = uri.split('.').pop()?.split('?')[0]?.toLowerCase();
  const dest = new File(dir, `${Crypto.randomUUID()}.${ext && ext.length <= 4 ? ext : 'jpg'}`);
  await new File(uri).copy(dest);
  return dest.uri;
}

/** Apaga do aparelho uma foto que saiu do perfil. Na web não há arquivo para apagar. */
export function deletePhoto(uri: string) {
  if (Platform.OS === 'web' || !uri.startsWith('file:')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // Se não der para apagar, só sobra um arquivo esquecido; não vale travar o app.
  }
}

function shrinkOnWeb(uri: string, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('canvas'));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    img.src = uri;
  });
}
