import { Component } from '@angular/core';

@Component({
  selector: 'app-product-card-skeleton',
  standalone: true,
  template: `
    <div class="relative flex flex-col h-full bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 rounded-xl sm:rounded-2xl overflow-hidden animate-pulse">
      <div class="w-full aspect-square bg-stone-200/80 dark:bg-stone-800"></div>
      <div class="flex flex-col p-2.5 sm:p-4 2xl:p-5 space-y-1.5 sm:space-y-2 2xl:space-y-3 flex-1 justify-between">
        <div class="space-y-1 sm:space-y-1.5 2xl:space-y-2">
          <div class="flex items-center justify-between gap-1">
            <span class="h-2.5 sm:h-3 w-14 rounded-full bg-amber-200/70 dark:bg-amber-900/50"></span>
            <span class="h-2.5 sm:h-3 w-10 rounded-full bg-stone-200 dark:bg-stone-700"></span>
          </div>
          <div class="space-y-1 min-h-[2rem] sm:min-h-[2.5rem] 2xl:min-h-[2.85rem]">
            <div class="h-3 sm:h-3.5 w-11/12 rounded-full bg-stone-200 dark:bg-stone-700"></div>
            <div class="h-3 sm:h-3.5 w-2/3 rounded-full bg-stone-200/80 dark:bg-stone-800"></div>
          </div>
          <div class="h-2.5 sm:h-3 w-4/5 rounded-full bg-stone-100 dark:bg-stone-800"></div>
        </div>
        <div class="pt-1.5 sm:pt-2 2xl:pt-3 border-t border-stone-100 dark:border-stone-800 space-y-1.5 sm:space-y-2 mt-auto">
          <div class="space-y-1">
            <div class="h-3.5 sm:h-4 w-20 rounded-full bg-stone-200 dark:bg-stone-700"></div>
            <div class="h-2.5 w-16 rounded-full bg-stone-100 dark:bg-stone-800"></div>
          </div>
          <div class="flex items-center gap-1 sm:gap-1.5">
            <div class="h-7 sm:h-8 w-[3.5rem] sm:w-[4.75rem] rounded-lg sm:rounded-xl bg-stone-100 dark:bg-stone-800 shrink-0"></div>
            <div class="h-7 sm:h-8 2xl:h-10 flex-1 rounded-lg sm:rounded-xl 2xl:rounded-2xl bg-amber-200/70 dark:bg-amber-900/40"></div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class ProductCardSkeletonComponent {}
