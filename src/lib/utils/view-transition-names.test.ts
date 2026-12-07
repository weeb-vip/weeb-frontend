import { describe, it, expect } from 'vitest';
import { titlePieceStyle, titleTransitionNames, transitionStyle } from './view-transition-names';

describe('titleTransitionNames', () => {
  it('names each piece of a title by its id', () => {
    const names = titleTransitionNames('2f1c-9a');
    expect(names?.art).toBe('title-art-2f1c-9a');
    expect(names?.name).toBe('title-name-2f1c-9a');
    expect(names?.cover).toBe('title-cover-2f1c-9a');
    expect(Object.values(names ?? {}).every((n) => n.endsWith('-2f1c-9a'))).toBe(true);
  });

  it('never gives two pieces the same name', () => {
    const names = Object.values(titleTransitionNames('x') ?? {});
    expect(new Set(names).size).toBe(names.length);
  });

  it('reduces an id to characters a CSS name may hold', () => {
    expect(titleTransitionNames('a b/c.d')?.art).toBe('title-art-a-b-c-d');
  });

  it('names nothing without an id', () => {
    expect(titleTransitionNames(null)).toBeNull();
    expect(titleTransitionNames('')).toBeNull();
  });
});

describe('transitionStyle', () => {
  it('writes the name, and the class when there is one', () => {
    expect(transitionStyle('title-art-1', 'title-art')).toBe(
      'view-transition-name: title-art-1; view-transition-class: title-art;',
    );
    expect(transitionStyle('x')).toBe('view-transition-name: x;');
  });

  it('writes nothing for no name', () => {
    expect(transitionStyle(null)).toBe('');
  });
});

describe('titlePieceStyle', () => {
  it('names a piece with the class it moves by', () => {
    expect(titlePieceStyle(titleTransitionNames('x'), 'synopsis')).toBe(
      'view-transition-name: title-synopsis-x; view-transition-class: title-move;',
    );
  });

  it('writes nothing without names', () => {
    expect(titlePieceStyle(null, 'cover')).toBe('');
  });
});
