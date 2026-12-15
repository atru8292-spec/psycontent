// Путь картинки слайда: ровно «свой id/slide-время.jpg». Проверка началом строки обходилась: «%2e%2e» в пути fetch сворачивает
// в «..», а читаем мы сервисным ключом, мимо прав базы (ревью 15.12). Поэтому точный шаблон, и при записи, и при чтении
export const svoyaKartinka = (userId: string, p: unknown): p is string =>
  typeof p === 'string' && !!userId && p.startsWith(`${userId}/`) && /^slide-\d{10,16}\.(?:jpg|png)$/.test(p.slice(userId.length + 1))
// тип файла по первым байтам, а не со слов браузера: битый файл ронял бы рисование слайда и весь архив
export const tipKartinki = (b: Uint8Array): 'jpg' | 'png' | null =>
  b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg' : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? 'png' : null
