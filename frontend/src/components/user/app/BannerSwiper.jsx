import React from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';

/** Auto-playing banner slider. Home loads it lazily, so the first banner can show
 *  before the slider code has arrived. */
const BannerSwiper = ({ banners, renderBanner, loop, delay, className = '', ...options }) => (
  <Swiper
    modules={[Autoplay, Pagination]}
    slidesPerView={1}
    loop={loop}
    autoplay={{ delay, disableOnInteraction: false, pauseOnMouseEnter: true }}
    pagination={{ clickable: true }}
    className={`home-banner-swiper ${className}`}
    {...options}
  >
    {banners.map((b, i) => (
      <SwiperSlide key={b._id || b.title}>{renderBanner(b, i)}</SwiperSlide>
    ))}
  </Swiper>
);

export default BannerSwiper;
