/**
 * The discovery hero.
 *
 * One deep-green statement surface at the top of the home feed: what the
 * product does in a sentence, a search entry point, and a handful of cravings
 * that jump straight into search results. The right-hand composition is
 * decoration - it is hidden from assistive tech and dropped below `md`, where
 * the feed itself should start as high as possible.
 */

import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { Bike, Hamburger, Search, Tag } from "lucide-react";

import { cn } from "@/lib/utils";
import { useCategories } from "@/lib/constants";

/** Cravings offered as one-tap searches. Ids from the shared category list. */
const CRAVINGS = ["pizza", "burgers", "grill", "sushi", "desserts"];

const float = {
  animate: { y: [0, -8, 0] },
  transition: { duration: 5, repeat: Infinity, ease: "easeInOut" },
};

export function HomeHero() {
  const { t } = useTranslation("discover");
  const navigate = useNavigate();
  const categories = useCategories();
  const cravings = CRAVINGS.map((id) => categories.find((c) => c.id === id)).filter(Boolean);

  return (
    <section
      aria-labelledby="home-hero-title"
      className="bg-hero text-hero-foreground relative isolate overflow-hidden rounded-xl px-6 py-8 sm:px-10 sm:py-12"
    >
      {/* Decorative ring */}
      <div
        aria-hidden="true"
        className="absolute -top-36 -right-28 -z-10 size-[26rem] rounded-full bg-white/5"
      />

      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <span className="bg-highlight text-highlight-foreground text-label inline-flex items-center gap-2 self-start rounded-full px-3.5 py-2 font-bold">
            <span className="relative flex size-2">
              <span className="bg-brand absolute inline-flex size-full animate-ping rounded-full opacity-60" />
              <span className="bg-brand relative inline-flex size-2 rounded-full" />
            </span>
            {t("hero.eyebrow")}
          </span>

          <p
            id="home-hero-title"
            className="text-[2.25rem] leading-[1.03] font-extrabold tracking-[-0.035em] text-balance sm:text-5xl lg:text-[3.5rem]"
          >
            {t("hero.titleStart")} <span className="text-highlight">{t("hero.titleHighlight")}</span>
          </p>

          <p className="text-hero-muted text-body-lg max-w-[46ch]">{t("hero.subtitle")}</p>

          <button
            type="button"
            onClick={() => navigate("/search")}
            className={cn(
              "bg-card text-muted-foreground flex h-14 w-full max-w-md items-center gap-3 rounded-full pr-2 pl-5 text-left",
              "shadow-raised transition-transform duration-(--duration-micro) hover:-translate-y-0.5",
            )}
          >
            <Search className="text-foreground size-5 shrink-0" aria-hidden="true" />
            <span className="text-body-lg min-w-0 flex-1 truncate">{t("search.placeholder")}</span>
            <span
              aria-hidden="true"
              className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-full"
            >
              <Search className="size-[1.125rem]" />
            </span>
          </button>

          <div className="flex flex-col gap-2.5">
            <span className="text-hero-muted text-label font-semibold">{t("hero.cravingLabel")}</span>
            <ul className="flex flex-wrap gap-2">
              {cravings.map(({ id, label, icon: Icon }) => (
                <li key={id}>
                  <Link
                    to={`/search?q=${encodeURIComponent(label)}`}
                    className={cn(
                      "text-label inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-4 font-semibold text-white",
                      "transition-colors duration-(--duration-micro) hover:bg-white hover:text-hero",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <HomeHeroArt />
      </div>
    </section>
  );
}

/**
 * The hero's illustration: a plate in a sunny ring with two floating stickers.
 * Decoration only, shared with the signed-out landing hero so the two read as
 * one product.
 */
export function HomeHeroArt({ className }) {
  const { t } = useTranslation("discover");

  return (
    <div
      aria-hidden="true"
      className={cn("relative hidden min-h-[19rem] items-center justify-center md:flex", className)}
    >
      <div className="bg-highlight flex size-72 items-center justify-center rounded-full">
        <div className="flex size-52 items-center justify-center rounded-full bg-white ring-[10px] ring-white/60">
          <Hamburger className="text-hero size-28" strokeWidth={1.1} />
        </div>
      </div>

      <motion.div
        {...float}
        className="bg-card text-card-foreground shadow-overlay absolute top-4 left-0 flex items-center gap-3 rounded-lg py-3 pr-4 pl-3"
      >
        <span className="bg-primary-subtle text-primary-subtle-foreground flex size-10 items-center justify-center rounded-sm">
          <Bike className="size-5" />
        </span>
        <span className="flex flex-col">
          <span className="text-caption text-muted-foreground font-semibold">{t("hero.liveTitle")}</span>
          <span className="text-label font-extrabold">{t("hero.liveBody")}</span>
        </span>
      </motion.div>

      <motion.div
        {...float}
        transition={{ ...float.transition, delay: 1.2 }}
        className="bg-deal text-deal-foreground shadow-overlay absolute right-2 bottom-6 flex -rotate-3 items-center gap-2 rounded-lg px-4 py-3"
      >
        <Tag className="size-5" />
        <span className="text-body font-extrabold">{t("hero.dealSticker")}</span>
      </motion.div>
    </div>
  );
}
