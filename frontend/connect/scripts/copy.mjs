// 화면 파일을 dist로 복사한다. cp 명령이 없는 Windows에서도 동작한다.
import { cp } from 'node:fs/promises';

await Promise.all(['index.html', 'css', 'data'].map(name => cp(name, `dist/${name}`, { recursive: true })));
