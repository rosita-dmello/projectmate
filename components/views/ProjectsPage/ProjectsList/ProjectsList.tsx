import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import useSWRInfinite from 'swr/infinite';
import { useDebounce } from 'usehooks-ts';
import { ProjectWrapper } from '../Project/Project';
import { ProjectSkeleton } from '../ProjectSkeleton';
import { IProject } from '../Project/Project.interface';
import { fetcher } from '@/lib/fetcher';
import { useShareModal } from '@/hooks/useShareModal';
import { ErrorPage } from '@/components/Common/Error';
import useGetAllTags from '@/hooks/useGetAllTags';
import { motion } from 'framer-motion';
import { Search, X, SlidersHorizontal, Check } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

const SKELETON_PROJECT_KEYS = [
  'proj-skel-1',
  'proj-skel-2',
  'proj-skel-3',
  'proj-skel-4',
];

const POPULAR_TAGS_LIMIT = 10;

export const ProjectsList = () => {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState(
    (router.query.search as string) || ''
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(() => {
    const queryTag = router.query.tag;
    if (!queryTag) return [];
    const raw = Array.isArray(queryTag) ? queryTag.join(',') : queryTag;
    return raw
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t && t.toLowerCase() !== 'all');
  });
  const [tagMode, setTagMode] = useState<'all' | 'any'>('all');
  const [tagModalSearch, setTagModalSearch] = useState('');
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const { openModal: openShareModal } = useShareModal();
  const { data: tagsResponse } = useGetAllTags();

  const updateUrl = (tags: string[], mode: 'all' | 'any', search: string) => {
    const query: Record<string, string> = {};
    if (tags.length > 0) {
      query.tag = tags.join(',');
      if (tags.length > 1 && mode === 'any') {
        query.tagMode = 'any';
      }
    }
    const cleanSearch = search.trim();
    if (cleanSearch) {
      query.search = cleanSearch;
    }
    router.push({ pathname: '/explore', query }, undefined, { shallow: true });
  };

  // Sync state if URL query parameters change
  useEffect(() => {
    if (router.isReady) {
      if (
        typeof router.query.tag === 'string' ||
        Array.isArray(router.query.tag)
      ) {
        const raw = Array.isArray(router.query.tag)
          ? router.query.tag.join(',')
          : router.query.tag;
        const parsed = raw
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t && t.toLowerCase() !== 'all');
        setSelectedTags(parsed);
      } else if (router.query.tag === undefined) {
        setSelectedTags([]);
      }
      if (router.query.tagMode === 'any' || router.query.tagMode === 'all') {
        setTagMode(router.query.tagMode);
      }
      if (typeof router.query.search === 'string') {
        setSearchQuery(router.query.search);
      }
    }
  }, [
    router.isReady,
    router.query.tag,
    router.query.tagMode,
    router.query.search,
  ]);

  const getKey = (pageIndex: number, previousPageData: IProject[] | null) => {
    // Reached the end if previous page had no data
    if (previousPageData && !previousPageData.length) return null;

    let cursorId = '';
    if (previousPageData && previousPageData.length > 0) {
      const lastProject = previousPageData[previousPageData.length - 1];
      if (!lastProject) return null;
      cursorId = lastProject.id;
    }

    const params = new URLSearchParams();
    if (cursorId) params.set('cursorId', cursorId);
    if (selectedTags.length > 0) {
      params.set('tag', selectedTags.join(','));
      if (selectedTags.length > 1 && tagMode === 'any') {
        params.set('tagMode', 'any');
      }
    }
    const query = debouncedSearchQuery.trim();
    if (query) params.set('search', query);

    const queryString = params.toString();
    return `/api/project${queryString ? `?${queryString}` : ''}`;
  };

  const { data, size, setSize, error, isLoading } = useSWRInfinite<IProject[]>(
    getKey,
    fetcher
  );

  const paginatedProjects = useMemo(() => data?.flat() ?? [], [data]);

  const isLoadingMore = data && typeof data[size - 1] === 'undefined';
  const isNotReachEnd = data && (data[data.length - 1]?.length ?? 0) > 0;

  useEffect(() => {
    const onScroll = () => {
      if (
        window.innerHeight + window.scrollY >=
        document.body.offsetHeight - 200
      ) {
        if (isNotReachEnd && !isLoadingMore) {
          setSize((prev) => prev + 1);
        }
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isNotReachEnd, isLoadingMore, setSize]);

  // Aggregate all tags from database with fallback to loaded projects
  const availableTags = useMemo(() => {
    const dbTags: string[] = Array.isArray(tagsResponse?.results)
      ? (tagsResponse.results as string[])
      : [];
    const visibleTags: string[] =
      paginatedProjects.flatMap((project) => project.tags) ?? [];
    return Array.from(new Set([...dbTags, ...visibleTags])).filter(Boolean);
  }, [tagsResponse?.results, paginatedProjects]);

  // Top popular tags for quick pill access
  const popularTags = useMemo(
    () => availableTags.slice(0, POPULAR_TAGS_LIMIT),
    [availableTags]
  );

  // Filtered tags inside the popover
  const filteredPopoverTags = useMemo(() => {
    const q = tagModalSearch.trim().toLowerCase();
    if (!q) return availableTags;
    return availableTags.filter((t) => t.toLowerCase().includes(q));
  }, [availableTags, tagModalSearch]);

  const handleClearFilters = () => {
    setSelectedTags([]);
    setSearchQuery('');
    router.push('/explore', undefined, { shallow: true });
  };

  const handleTagToggle = (tag: string) => {
    const trimmed = tag.trim();
    const exists = selectedTags.some(
      (t) => t.toLowerCase() === trimmed.toLowerCase()
    );
    const nextTags = exists
      ? selectedTags.filter((t) => t.toLowerCase() !== trimmed.toLowerCase())
      : [...selectedTags, trimmed];

    setSelectedTags(nextTags);
    updateUrl(nextTags, tagMode, searchQuery);
  };

  const handleClearTags = () => {
    setSelectedTags([]);
    updateUrl([], tagMode, searchQuery);
  };

  const handleModeToggle = (mode: 'all' | 'any') => {
    setTagMode(mode);
    updateUrl(selectedTags, mode, searchQuery);
  };

  if (error) return <ErrorPage />;

  return (
    <div className="space-y-7">
      <div className="grid gap-5 border-2 border-[#0f0f0f] bg-white p-5 shadow-[4px_4px_0_0_#0f0f0f] md:grid-cols-[minmax(240px,1fr)_2fr] md:items-start md:p-6">
        <div>
          <label
            htmlFor="project-search"
            className="mb-2 block text-[11px] font-bold uppercase tracking-[0.16em] text-gray-500"
          >
            Search projects (All repositories)
          </label>
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
              size={18}
              aria-hidden="true"
            />
            <input
              id="project-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by title, description, or tag..."
              className="w-full border-2 border-[#0f0f0f] bg-[#f8f9fa] py-3 pl-10 pr-9 text-sm outline-none transition-colors placeholder:text-gray-500 focus:border-[#0044ff]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gray-500">
              Browse by tag{' '}
              {availableTags.length > 0 && `(${availableTags.length})`}
            </p>
            {selectedTags.length > 0 && (
              <button
                type="button"
                onClick={handleClearTags}
                className="text-xs font-bold uppercase text-[#0044ff] underline underline-offset-2 hover:text-[#0f0f0f]"
              >
                Clear{' '}
                {selectedTags.length === 1
                  ? 'tag'
                  : `all (${selectedTags.length})`}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={selectedTags.length === 0}
              onClick={handleClearTags}
              className={`border-2 border-[#0f0f0f] px-3 py-1.5 text-xs font-bold transition-colors ${
                selectedTags.length === 0
                  ? 'bg-[#0f0f0f] text-white shadow-[2px_2px_0_0_#0f0f0f]'
                  : 'bg-white text-[#0f0f0f] hover:bg-[#0044ff] hover:text-white'
              }`}
            >
              All
            </button>

            {/* Popular quick-access tags */}
            {popularTags.map((tag) => {
              const isSelected = selectedTags.some(
                (t) => t.toLowerCase() === tag.toLowerCase()
              );
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleTagToggle(tag)}
                  className={`flex items-center gap-1.5 border-2 border-[#0f0f0f] px-3 py-1.5 text-xs font-bold transition-colors ${
                    isSelected
                      ? 'bg-[#0044ff] text-white shadow-[2px_2px_0_0_#0f0f0f]'
                      : 'bg-white text-[#0f0f0f] hover:bg-[#0044ff] hover:text-white'
                  }`}
                >
                  {isSelected && <Check size={12} className="stroke-[3]" />}
                  <span>{tag}</span>
                </button>
              );
            })}

            {/* Searchable Popover for the full tag catalog at scale */}
            {availableTags.length > POPULAR_TAGS_LIMIT && (
              <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-1.5 border-2 border-dashed border-[#0f0f0f] bg-[#f8f9fa] px-3 py-1.5 text-xs font-bold text-[#0044ff] transition-colors hover:bg-[#0f0f0f] hover:text-white"
                  >
                    <SlidersHorizontal size={12} />
                    <span>
                      All tags ({availableTags.length})
                      {selectedTags.length > 0 &&
                        ` • ${selectedTags.length} active`}
                    </span>
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-80 rounded-none border-2 border-[#0f0f0f] bg-white p-3 shadow-[5px_5px_0_0_#0044ff]"
                >
                  <div className="mb-2">
                    <div className="mb-1.5 flex items-center justify-between">
                      <p className="font-display text-xs font-black uppercase tracking-wider text-gray-500">
                        Filter tags
                      </p>
                      {selectedTags.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearTags}
                          className="text-[10px] font-bold uppercase text-red-600 hover:underline"
                        >
                          Clear ({selectedTags.length})
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Search
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                        size={14}
                      />
                      <input
                        type="search"
                        value={tagModalSearch}
                        onChange={(e) => setTagModalSearch(e.target.value)}
                        placeholder="Filter tags..."
                        className="w-full border-2 border-[#0f0f0f] bg-[#f8f9fa] py-1.5 pl-8 pr-2 text-xs text-[#0f0f0f] outline-none focus:border-[#0044ff]"
                      />
                    </div>
                  </div>
                  <div className="project-modal-scroll max-h-56 space-y-1 overflow-y-auto pr-1">
                    {filteredPopoverTags.length === 0 ? (
                      <p className="py-4 text-center text-xs text-gray-500">
                        No tags found
                      </p>
                    ) : (
                      filteredPopoverTags.map((tag) => {
                        const isSelected = selectedTags.some(
                          (t) => t.toLowerCase() === tag.toLowerCase()
                        );
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleTagToggle(tag)}
                            className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs font-bold transition-colors ${
                              isSelected
                                ? 'bg-[#0044ff] text-white'
                                : 'text-[#0f0f0f] hover:bg-[#eaf0ff] hover:text-[#0044ff]'
                            }`}
                          >
                            <span>{tag}</span>
                            {isSelected && (
                              <Check size={14} className="stroke-[3]" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t border-gray-200 pt-2">
                    <span className="text-[10px] text-gray-500">
                      {selectedTags.length} tag
                      {selectedTags.length === 1 ? '' : 's'} selected
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsPopoverOpen(false)}
                      className="border border-[#0f0f0f] bg-[#0f0f0f] px-3 py-1 text-[11px] font-bold uppercase text-white hover:bg-[#0044ff]"
                    >
                      Done
                    </button>
                  </div>
                </PopoverContent>
              </Popover>
            )}
          </div>

          {/* Active filter chips & AND/OR mode toggle when tags are selected */}
          {selectedTags.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-200 pt-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Active tags:
              </span>
              {selectedTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleTagToggle(tag)}
                  className="flex items-center gap-1.5 border border-[#0f0f0f] bg-[#0044ff] px-2 py-0.5 text-xs font-bold text-white shadow-[1px_1px_0_0_#0f0f0f] transition-colors hover:bg-red-600"
                  title="Click to remove tag"
                >
                  <span>{tag}</span>
                  <X size={12} aria-hidden="true" />
                </button>
              ))}

              {selectedTags.length > 1 && (
                <div
                  className="inline-flex items-center border-2 border-[#0f0f0f] bg-[#f8f9fa] p-0.5 text-[10px] font-bold uppercase shadow-[1px_1px_0_0_#0f0f0f]"
                  role="group"
                  aria-label="Tag match mode"
                >
                  <button
                    type="button"
                    onClick={() => handleModeToggle('all')}
                    className={`px-2 py-0.5 transition-colors ${
                      tagMode === 'all'
                        ? 'bg-[#0f0f0f] text-white'
                        : 'text-gray-600 hover:text-black'
                    }`}
                    title="Projects must contain ALL selected tags"
                  >
                    Match All (AND)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeToggle('any')}
                    className={`px-2 py-0.5 transition-colors ${
                      tagMode === 'any'
                        ? 'bg-[#0f0f0f] text-white'
                        : 'text-gray-600 hover:text-black'
                    }`}
                    title="Projects can contain ANY selected tag"
                  >
                    Match Any (OR)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between border-b-2 border-[#0f0f0f] pb-3">
        <div className="flex items-center gap-3">
          <p className="font-display text-sm font-bold uppercase tracking-wide">
            {paginatedProjects.length}{' '}
            {paginatedProjects.length === 1 ? 'project' : 'projects'} shown
          </p>
          {(selectedTags.length > 0 || debouncedSearchQuery) && (
            <span className="text-xs text-gray-500">
              (Filtered across database)
            </span>
          )}
        </div>
        {selectedTags.length > 0 || searchQuery ? (
          <button
            type="button"
            className="text-xs font-bold uppercase text-[#0044ff] underline underline-offset-4"
            onClick={handleClearFilters}
          >
            Clear filters
          </button>
        ) : null}
      </div>
      <motion.ul
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="grid h-full grid-cols-1 gap-6 md:grid-cols-2 md:gap-8"
      >
        {isLoading
          ? SKELETON_PROJECT_KEYS.map((key) => <ProjectSkeleton key={key} />)
          : paginatedProjects.map((project: IProject) => (
              <ProjectWrapper
                key={project.id}
                id={project.id}
                description={project.description}
                title={project.title}
                tags={project.tags}
                author={project.author.name}
                username={project.author.username}
                authorImage={project.author.image}
                createdAt={project.createdAt}
                githubRepository={project.githubRepository}
                liveUrl={project.liveUrl}
                openShareModal={openShareModal}
              />
            ))}
      </motion.ul>
      {paginatedProjects.length === 0 && !isLoading && (
        <div className="border-2 border-dashed border-[#0f0f0f] bg-white px-6 py-16 text-center">
          <p className="font-display text-xl font-black uppercase">
            No projects found
          </p>
          <p className="mt-2 text-sm text-gray-600">
            {selectedTags.length > 0 && debouncedSearchQuery
              ? `No projects matching "${debouncedSearchQuery}" tagged with ${selectedTags.join(
                  tagMode === 'any' ? ' OR ' : ' AND '
                )}.`
              : selectedTags.length > 0
              ? `No projects tagged with ${selectedTags.join(
                  tagMode === 'any' ? ' OR ' : ' AND '
                )}.`
              : debouncedSearchQuery
              ? `No projects matching "${debouncedSearchQuery}".`
              : 'Try another search or clear the selected tags.'}
          </p>
          {(selectedTags.length > 0 || searchQuery) && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-4 border-2 border-[#0f0f0f] bg-[#0044ff] px-4 py-2 font-display text-xs font-bold uppercase text-white shadow-[3px_3px_0_0_#0f0f0f] hover:bg-[#0f0f0f]"
            >
              Reset filters
            </button>
          )}
        </div>
      )}
      {data && isLoadingMore && isNotReachEnd ? (
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
          {SKELETON_PROJECT_KEYS.map((key) => (
            <ProjectSkeleton key={key} />
          ))}
        </ul>
      ) : null}
    </div>
  );
};
