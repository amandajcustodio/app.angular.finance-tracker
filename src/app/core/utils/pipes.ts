import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { Pipe, PipeTransform } from '@angular/core';
import { formatCurrency } from './money.utils';
import { formatDate } from './date.utils';
import {
  CATEGORY_TYPE_LABELS,
  ENTRY_TYPE_LABELS,
  FREQUENCY_LABELS,
} from './labels';
import { CategoryType } from '../models/category.model';
import { FinancialEntryType, FinancialFrequency } from '../models/financial.types';

registerLocaleData(localePt);

@Pipe({ name: 'brl', standalone: true })
export class BrlPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value === null || value === undefined) {
      return '—';
    }
    return formatCurrency(value);
  }
}

@Pipe({ name: 'brDate', standalone: true })
export class BrDatePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return formatDate(value);
  }
}

@Pipe({ name: 'entryTypeLabel', standalone: true })
export class EntryTypeLabelPipe implements PipeTransform {
  transform(value: FinancialEntryType | null | undefined): string {
    return value ? ENTRY_TYPE_LABELS[value] : '—';
  }
}

@Pipe({ name: 'frequencyLabel', standalone: true })
export class FrequencyLabelPipe implements PipeTransform {
  transform(value: FinancialFrequency | null | undefined): string {
    return value ? FREQUENCY_LABELS[value] : '—';
  }
}

@Pipe({ name: 'categoryTypeLabel', standalone: true })
export class CategoryTypeLabelPipe implements PipeTransform {
  transform(value: CategoryType | null | undefined): string {
    return value ? CATEGORY_TYPE_LABELS[value] : '—';
  }
}
