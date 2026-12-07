import React, { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiBookOpen } from 'react-icons/fi';
import api from '../../utils/api';
import { PageHeader, EmptyState, Spinner, Sheet, ProductImage } from './app/ui';

const titleCase = (s = '') => s.charAt(0) + s.slice(1).toLowerCase();
const readLabel = (r) => {
  const m = String(r || '').match(/\d+/);
  return m ? `${m[0]} min read` : '';
};

const BlogSection = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const catParam = searchParams.get('category');

  const [dynamicBlogs, setDynamicBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBlog, setSelectedBlog] = useState(null);

  useEffect(() => {
    const fetchBlogs = async () => {
      try {
        const res = await api.get('/blogs');
        setDynamicBlogs(res.data?.data?.blogs || []);
      } catch (err) {
        console.error('Failed to fetch blogs:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchBlogs();
  }, []);

  const categories = useMemo(
    () => [...new Set(dynamicBlogs.map((b) => b.category).filter(Boolean))],
    [dynamicBlogs]
  );

  const filteredBlogs = catParam
    ? dynamicBlogs.filter((b) => b.category?.toLowerCase() === catParam.toLowerCase())
    : dynamicBlogs;

  const setCat = (c) => {
    const next = new URLSearchParams(searchParams);
    if (c) next.set('category', c.toLowerCase());
    else next.delete('category');
    setSearchParams(next, { replace: true });
  };

  const [featured, ...rest] = filteredBlogs;

  return (
    <div className="min-h-screen bg-white pb-10">
      <PageHeader title="Health guides" subtitle="Practical advice on care at home, equipment and everyday health" />

      <div className="app-container pt-4 lg:pt-0">
        {categories.length > 1 && (
          <div className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 flex gap-2 overflow-x-auto no-scrollbar mb-5">
            <button type="button" onClick={() => setCat(null)} className={`chip shrink-0 ${!catParam ? 'chip-on' : 'chip-off'}`}>All</button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`chip shrink-0 ${catParam?.toLowerCase() === c.toLowerCase() ? 'chip-on' : 'chip-off'}`}
              >
                {titleCase(c)}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <Spinner />
        ) : filteredBlogs.length === 0 ? (
          <EmptyState
            className="min-h-[50vh] justify-center"
            icon={<FiBookOpen size={30} />}
            title="No guides yet"
            body="We’re writing guides on choosing and using home-care equipment. Check back soon."
            action={<Link to="/categories" className="btn-cta btn-md">Browse products</Link>}
          />
        ) : (
          <>
            {featured && (
              <button
                type="button"
                onClick={() => setSelectedBlog(featured)}
                className="w-full text-left rounded-3xl overflow-hidden bg-surface lg:grid lg:grid-cols-2 group"
              >
                <ProductImage src={featured.image} alt="" imgClassName="object-cover" className="aspect-[16/10] lg:aspect-auto lg:h-full bg-line" />
                <div className="p-5 lg:p-10 lg:flex lg:flex-col lg:justify-center">
                  <p className="text-[13px] font-semibold text-primary">
                    {titleCase(featured.category)}{readLabel(featured.readTime) ? ` · ${readLabel(featured.readTime)}` : ''}
                  </p>
                  <h2 className="mt-1 text-[22px] lg:text-[32px] font-extrabold text-ink leading-tight group-hover:text-primary transition-colors">{featured.title}</h2>
                  <p className="mt-2 text-[15px] lg:text-[17px] text-ink-muted line-clamp-3">{featured.excerpt}</p>
                  <span className="mt-4 text-[15px] font-semibold text-primary">Read guide</span>
                </div>
              </button>
            )}

            {rest.length > 0 && (
              <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-8">
                {rest.map((blog) => (
                  <button key={blog._id} type="button" onClick={() => setSelectedBlog(blog)} className="text-left group">
                    <ProductImage src={blog.image} alt="" imgClassName="object-cover" className="aspect-[16/10] rounded-2xl bg-surface" />
                    <p className="mt-3 text-[13px] font-semibold text-primary">
                      {titleCase(blog.category)}{readLabel(blog.readTime) ? ` · ${readLabel(blog.readTime)}` : ''}
                    </p>
                    <h3 className="mt-0.5 text-[17px] font-bold text-ink leading-snug group-hover:text-primary transition-colors">{blog.title}</h3>
                    <p className="mt-1 text-[15px] text-ink-muted line-clamp-2">{blog.excerpt}</p>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <Sheet open={!!selectedBlog} onClose={() => setSelectedBlog(null)} title={selectedBlog ? titleCase(selectedBlog.category) : ''} wide>
        {selectedBlog && (
          <article>
            <ProductImage src={selectedBlog.image} alt="" imgClassName="object-cover" className="aspect-[16/9] rounded-2xl bg-surface" />
            <h2 className="mt-4 text-[24px] font-extrabold text-ink leading-tight">{selectedBlog.title}</h2>
            <p className="mt-1 text-[13px] text-ink-muted">
              {[selectedBlog.author, selectedBlog.date && titleCase(selectedBlog.date), readLabel(selectedBlog.readTime)].filter(Boolean).join(' · ')}
            </p>
            <p className="mt-4 text-[17px] text-ink-soft leading-relaxed font-semibold">{selectedBlog.excerpt}</p>
            <div className="mt-4 text-[17px] text-ink-soft leading-relaxed whitespace-pre-line">{selectedBlog.content}</div>
          </article>
        )}
      </Sheet>
    </div>
  );
};

export default BlogSection;
