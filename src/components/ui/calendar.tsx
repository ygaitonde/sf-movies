'use client';

import { formatInTimeZone } from 'date-fns-tz';
import { PACIFIC } from '@/lib/pacific';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek } from 'date-fns';
import { MovieSchedule } from '@/types/movie';

interface CalendarProps {
  schedules: Map<string, MovieSchedule[]>;
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
}

export default function Calendar({ schedules, selectedDate, onDateSelect }: CalendarProps) {
  const currentMonth = selectedDate;
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const handlePrevMonth = () => onDateSelect(subMonths(monthStart, 1));
  const handleNextMonth = () => onDateSelect(addMonths(monthStart, 1));

  const getSchedulesForDate = (date: Date) => schedules.get(format(date, 'yyyy-MM-dd')) ?? [];

  const getDayStyle = (date: Date) => {
    const daySchedules = getSchedulesForDate(date);
    const isCurrentMonth = isSameMonth(date, currentMonth);
    const isSelected = isSameDay(date, selectedDate);
    
    return {
      minHeight: '90px',
      height: '100%',
      padding: '6px',
      border: '1px solid #000',
      cursor: 'pointer',
      backgroundColor: isSelected ? '#000' : (isCurrentMonth ? '#fff' : '#f5f5f5'),
      color: isSelected ? '#fff' : (isCurrentMonth ? '#000' : '#999'),
      fontSize: '12px',
      textDecoration: 'none',
      fontWeight: daySchedules.length > 0 && isCurrentMonth ? 'bold' : 'normal',
      display: 'flex',
      flexDirection: 'column' as const,
      justifyContent: 'flex-start',
      gap: '4px'
    };
  };

  return (
    <div style={{ border: '1px solid #000' }}>
      {/* Calendar Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px', borderBottom: '1px solid #000' }}>
        <button onClick={handlePrevMonth}>
          ← Previous
        </button>
        
        <h2 style={{ fontSize: '16px', fontWeight: 'normal' }}>
          {format(currentMonth, 'MMMM yyyy')}
        </h2>
        
        <button onClick={handleNextMonth}>
          Next →
        </button>
      </div>

      {/* Weekday Headers */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} style={{ padding: '4px 2px', textAlign: 'center', borderBottom: '1px solid #000', fontSize: '10px', fontWeight: 'bold' }}>
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
        {days.map(day => {
          const daySchedules = getSchedulesForDate(day);
          const isCurrentMonth = isSameMonth(day, currentMonth);
          
          return (
            <div
              key={day.toString()}
              style={getDayStyle(day)}
              onClick={() => onDateSelect(day)}
            >
              <div style={{ fontSize: '12px', fontWeight: 'bold', flexShrink: 0 }}>
                {format(day, 'd')}
              </div>
              
              {daySchedules.length > 0 && isCurrentMonth && (
                <div style={{ fontSize: '11px', lineHeight: '1.2', flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  {daySchedules
                    .slice(0, 3)
                    .map((schedule, index) => {
                      const startTime = schedule.showtimes[0].startTime;
                      const timeLabel = formatInTimeZone(startTime, PACIFIC, 'h:mm a');

                      return (
                        <div
                          key={index}
                          style={{
                            overflow: 'hidden',
                            display: '-webkit-box',
                            WebkitBoxOrient: 'vertical',
                            WebkitLineClamp: 3
                          }}
                        >
                          {timeLabel && (
                            <span style={{ fontWeight: 'normal', marginRight: '4px' }}>{timeLabel}:</span>
                          )}
                          <span style={{ fontWeight: 'normal', whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{schedule.movie.title}</span>
                        </div>
                      );
                    })}
                  {daySchedules.length > 3 && (
                    <div style={{ fontStyle: 'italic' }}>+{daySchedules.length - 3} more</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
