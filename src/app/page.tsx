"use client";

import { useState, useEffect, useMemo } from "react";
import { MovieSchedule, FilterOptions, APIResponse } from "@/types/movie";
import Calendar from "@/components/ui/calendar";
import MovieCard from "@/components/ui/movie-card";
import FilterPanel from "@/components/ui/filter-panel";
import { format, addDays, subDays } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { PACIFIC } from "@/lib/pacific";
import { dailySchedules } from "@/lib/daily-schedules";

export default function Home() {
  const [schedules, setSchedules] = useState<MovieSchedule[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [filters, setFilters] = useState<FilterOptions>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // The page is statically built. Resolve today in SF when the browser opens it.
  useEffect(() => setSelectedDate(toZonedTime(new Date(), PACIFIC)), []);

  const selectedDateKey = selectedDate ? format(selectedDate, "yyyy-MM-dd") : "";
  const month = selectedDateKey.slice(0, 7);

  useEffect(() => {
    if (!month) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ date: month + "-01" });
        if (filters.theaters?.length) params.set("theaters", filters.theaters.join(","));
        if (filters.genres?.length) params.set("genres", filters.genres.join(","));
        const response = await fetch(`/api/showtimes?${params}`, { signal });
        const result: APIResponse<MovieSchedule[]> = await response.json();
        if (signal.aborted) return;
        setSchedules(result.data ?? []);
        setError(result.error ?? (result.success ? null : "Failed to fetch schedules"));
      } catch {
        if (signal.aborted) return;
        setSchedules([]);
        setError("Network error occurred");
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [filters, month]);

  const byDay = useMemo(() => dailySchedules(schedules), [schedules]);
  if (!selectedDate) return <p>Loading movies...</p>;
  const filteredSchedules = byDay.get(selectedDateKey) ?? [];
  const uniqueMovieCount = new Set(filteredSchedules.map(s => s.movie.title)).size;

  return (
    <div
      style={{
        maxWidth: "1000px",
        margin: "0 auto",
        padding: "10px",
        fontFamily: "Times New Roman, serif",
      }}
    >
      {/* Header */}
      <h1
        style={{ fontSize: "24px", marginBottom: "4px", fontWeight: "normal" }}
      >
        SF Indie Movie Calendar
      </h1>
      <p style={{ marginBottom: "20px", fontSize: "14px" }}>
        Independent theaters: Roxie, Balboa, Vogue, 4-Star, New People Cinema
      </p>

      {/* Theater Filter */}
      <div
        style={{
          marginBottom: "20px",
          borderBottom: "1px solid #000",
          paddingBottom: "10px",
        }}
      >
        <FilterPanel filters={filters} onFiltersChange={setFilters} />
      </div>

      {/* Calendar */}
      <div style={{ marginBottom: "20px" }}>
        <Calendar
          schedules={byDay}
          selectedDate={selectedDate}
          onDateSelect={setSelectedDate}
        />
      </div>

      {/* Selected Date */}
      <div style={{ borderTop: "1px solid #000", paddingTop: "20px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "10px",
          }}
        >
          <button
            onClick={() => setSelectedDate(subDays(selectedDate, 1))}
            style={{
              fontSize: "16px",
              cursor: "pointer",
              background: "none",
              border: "none",
              padding: "5px 10px",
            }}
            aria-label="Previous day"
          >
            ←
          </button>
          <h2
            style={{
              fontSize: "18px",
              fontWeight: "normal",
              margin: "0",
              textAlign: "center",
              flex: 1,
            }}
          >
            {format(selectedDate, "EEEE, MMMM d, yyyy")}
          </h2>
          <button
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            style={{
              fontSize: "16px",
              cursor: "pointer",
              background: "none",
              border: "none",
              padding: "5px 10px",
            }}
            aria-label="Next day"
          >
            →
          </button>
        </div>

        {loading && (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <div
              style={{
                display: "inline-block",
                width: "20px",
                height: "20px",
                border: "2px solid #000",
                borderTop: "2px solid transparent",
                borderRadius: "50%",
                animation: "spin 1s linear infinite",
                marginBottom: "10px",
              }}
            ></div>
            <p style={{ margin: 0, fontSize: "14px" }}>Loading movies...</p>
          </div>
        )}

        {error && (
          <p
            style={{
              border: "1px solid #000",
              padding: "10px",
              marginBottom: "10px",
            }}
          >
            Error: {error}
          </p>
        )}

        {!loading && !error && filteredSchedules.length === 0 && (
          <p>No movies scheduled for this date.</p>
        )}

        {!loading && filteredSchedules.length > 0 && (
          <p style={{ fontSize: "14px", marginBottom: "15px" }}>
            {uniqueMovieCount} movie{uniqueMovieCount !== 1 ? "s" : ""} playing
          </p>
        )}

        {/* Movie List */}
        {!loading && filteredSchedules.map((schedule) => (
          <MovieCard
            key={`${schedule.theater.id}-${schedule.movie.id}`}
            schedule={schedule}
          />
        ))}
      </div>
    </div>
  );
}
