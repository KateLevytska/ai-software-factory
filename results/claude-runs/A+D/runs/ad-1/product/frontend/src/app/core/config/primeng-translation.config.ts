import { Translation } from 'primeng/api';

/**
 * The words PrimeNG's own controls say, in the product's language (FE-TEXT-01): a multi-select's
 * count of chosen items, an empty list or search, the filter's placeholder.
 */
export const PRIMENG_TRANSLATION: Translation = {
  selectionMessage: 'Обрано: {0}',
  emptySelectionMessage: 'Нічого не обрано',
  emptyMessage: 'Немає варіантів',
  emptyFilterMessage: 'Нічого не знайдено',
  emptySearchMessage: 'Нічого не знайдено',
  searchMessage: 'Знайдено: {0}',
  choose: 'Обрати',
  clear: 'Очистити',
  apply: 'Застосувати',
  cancel: 'Скасувати',
  accept: 'Так',
  reject: 'Ні',
  aria: {
    close: 'Закрити',
    selectAll: 'Обрати все',
    unselectAll: 'Зняти все',
    removeLabel: 'Прибрати',
  },
};
