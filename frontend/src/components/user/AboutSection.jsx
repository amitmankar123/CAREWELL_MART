import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FiShield, FiTruck, FiRefreshCw, FiHeadphones } from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import { categoryLink } from '../../utils/categories';
import { PageHeader, ProductImage } from './app/ui';

const promises = [
  { icon: FiShield, title: 'Genuine products', body: 'Sourced from brands and authorised distributors, never grey-market stock.' },
  { icon: FiTruck, title: 'Delivered to your door', body: 'Bulky items like wheelchairs and walkers arrive ready to use.' },
  { icon: FiRefreshCw, title: 'Easy returns', body: 'If something arrives damaged or isn’t right, return it for a refund.' },
  { icon: FiHeadphones, title: 'People who can help', body: 'Not sure which walker or monitor to pick? Ask us before you buy.' },
];

const mission = [
  'Make reliable home-care equipment easy to find and fairly priced',
  'Describe every product plainly, with honest sizes and specifications',
  'Deliver on time and keep you informed at every step',
  'Listen to feedback from patients, families and caregivers, and keep improving',
];

const AboutSection = () => {
  const { products, categories } = useShop();

  const showcase = useMemo(() => {
    const seen = new Set();
    return products.filter((p) => p.image && !seen.has(p.category) && seen.add(p.category)).slice(0, 4);
  }, [products]);

  return (
    <div className="min-h-screen bg-white pb-10">
      <PageHeader title="About Carewellmart" />

      <div className="app-container pt-4 lg:pt-0">
        {/* Intro */}
        <section className="rounded-3xl bg-gradient-to-br from-primary-deep via-primary-dark to-primary text-white p-6 lg:p-12 lg:grid lg:grid-cols-2 lg:gap-10 lg:items-center overflow-hidden">
          <div>
            <h2 className="text-[28px] lg:text-[44px] font-extrabold leading-tight">Care equipment for home, chosen with care.</h2>
            <p className="mt-4 text-[17px] text-white/85 max-w-xl leading-relaxed">
              Carewellmart is an Indian online store for mobility aids, health monitors, bath safety and
              everyday medical supplies. We help patients, families and caregivers get the right equipment
              at home, quickly and without guesswork.
            </p>
            <Link to="/categories" className="btn-cta btn-lg mt-6">Shop by category</Link>
          </div>
          {showcase.length > 0 && (
            <div className="mt-8 lg:mt-0 grid grid-cols-2 gap-3">
              {showcase.map((p) => (
                <Link key={p._id} to={`/product/${p._id}`} className="rounded-2xl bg-white p-2">
                  <ProductImage src={p.image} alt={p.name} className="aspect-square rounded-xl bg-surface" />
                  <p className="mt-2 px-1 pb-1 text-[13px] font-semibold text-ink truncate">{p.category}</p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Promises */}
        <section className="mt-8">
          <h2 className="text-[22px] font-extrabold text-ink">What you can expect</h2>
          <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {promises.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-2xl bg-surface p-5">
                <span className="w-11 h-11 rounded-full bg-white text-primary flex items-center justify-center"><Icon size={22} /></span>
                <h3 className="mt-3 text-base font-bold text-ink">{title}</h3>
                <p className="mt-1 text-[15px] text-ink-muted leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-10 lg:grid lg:grid-cols-12 lg:gap-10">
          {/* Mission */}
          <section className="lg:col-span-7">
            <h2 className="text-[22px] font-extrabold text-ink">Our mission</h2>
            <ul className="mt-4 space-y-3">
              {mission.map((m) => (
                <li key={m} className="flex gap-3 text-[17px] text-ink-soft leading-relaxed">
                  <span className="mt-2.5 w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden />
                  {m}
                </li>
              ))}
            </ul>
            {categories.length > 0 && (
              <>
                <h2 className="mt-10 text-[22px] font-extrabold text-ink">What we sell</h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <Link key={c.code} to={categoryLink(c)} className="chip chip-off">{c.name}</Link>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Company */}
          <aside className="mt-10 lg:mt-0 lg:col-span-5">
            <div className="card p-6">
              <h2 className="text-lg font-bold text-ink">Company details</h2>
              <dl className="mt-4 space-y-3 text-[15px]">
                <div>
                  <dt className="text-ink-muted">Registered name</dt>
                  <dd className="font-semibold text-ink">Carewellmart Private Limited</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">CIN</dt>
                  <dd className="font-semibold text-ink tabular">U47722HR2026PTC142451</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Registered office</dt>
                  <dd className="font-semibold text-ink">Plot No. 34, 4-291, Road No. 13, P.S. Rao Nagar, Near Sai Baba Temple, Dammaiguda, Medchal-Malkajgiri District, Hyderabad, Telangana – 500083, India</dd>
                </div>
              </dl>
              <div className="mt-6 flex gap-2">
                <Link to="/contact" className="btn-primary btn-md flex-1">Contact us</Link>
                <Link to="/support" className="btn-outline btn-md flex-1">Get help</Link>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default AboutSection;
