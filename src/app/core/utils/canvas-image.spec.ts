import { canvasToPngBlob, downloadBlob, toImageFileName } from './canvas-image';

describe('toImageFileName', () => {
  it('tira acentos, espaços e símbolos do que a criança escreveu', () => {
    expect(toImageFileName('Meu Dinossauro Laranja!', 'desenho')).toBe('meu-dinossauro-laranja.png');
    expect(toImageFileName('  Foguete   à  Lua ', 'desenho')).toBe('foguete-a-lua.png');
  });

  it('usa o nome reserva quando não sobra nenhuma letra', () => {
    expect(toImageFileName('', 'pedro-paint')).toBe('pedro-paint.png');
    expect(toImageFileName('🦖🚀', 'desenho')).toBe('desenho.png');
  });
});

describe('canvasToPngBlob', () => {
  it('gera um PNG da folha', async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;

    const blob = await canvasToPngBlob(canvas);

    expect(blob?.type).toBe('image/png');
  });
});

describe('downloadBlob', () => {
  it('baixa pelo link temporário com o nome pedido e libera a URL', () => {
    const clickSpy = spyOn(HTMLAnchorElement.prototype, 'click');
    const revokeSpy = spyOn(URL, 'revokeObjectURL').and.callThrough();

    downloadBlob(new Blob(['x'], { type: 'image/png' }), 'quadro.png');

    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect((clickSpy.calls.mostRecent().object as HTMLAnchorElement).download).toBe('quadro.png');
    expect(revokeSpy).toHaveBeenCalledTimes(1);
  });
});
