'use client';

import { del, put } from '@/lib/client';
import { SectionedEditor } from '@/components/admin/json-form';

export function ContentEditor({ contentKey, value }: { contentKey: string; value: any }) {
  return <SectionedEditor initial={value} onSave={(v) => put(`/api/admin/content/${contentKey}`, v)} onReset={() => del(`/api/admin/content/${contentKey}`)} />;
}
