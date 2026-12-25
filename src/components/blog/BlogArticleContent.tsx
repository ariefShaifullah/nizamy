import React from 'react';

interface BlogArticleContentProps {
  cleanContent: string;
  tags: string[];
}

export default function BlogArticleContent({ cleanContent, tags }: BlogArticleContentProps) {
  return (
    <>
      <div
        className="prose prose-slate dark:prose-invert max-w-none w-full
          prose-headings:text-slate-900 dark:prose-headings:text-white
          prose-h2:text-2xl prose-h3:text-xl
          prose-h2:font-bold prose-h3:font-semibold
          prose-p:text-slate-700 dark:prose-p:text-slate-300 prose-p:leading-relaxed prose-p:text-left
          prose-a:text-teal-700 dark:prose-a:text-teal-400 prose-a:font-semibold hover:prose-a:text-teal-800 dark:hover:prose-a:text-teal-300
          prose-strong:text-slate-900 dark:prose-strong:text-white
          prose-li:text-slate-700 dark:prose-li:text-slate-300 prose-li:text-left
          prose-img:max-w-full prose-img:mx-auto prose-img:rounded-xl
          prose-pre:max-w-full prose-pre:overflow-x-auto
          prose-table:block prose-table:overflow-x-auto"
        dangerouslySetInnerHTML={{ __html: cleanContent }}
      />

      {tags.length > 0 && (
        <div className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800" aria-label="Tag Artikel">
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 text-xs font-medium rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
