import { useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SUBJECTS } from "@/lib/orar/types";
import { cn } from "@/lib/utils";

/** Alege o materie din listă sau scrie una nouă. */
export function SubjectInput({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: string;
  onChange: (subject: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const typed = text.trim();
  const isNew = typed && !SUBJECTS.some((s) => s.toLowerCase() === typed.toLowerCase());

  const choose = (subject: string) => {
    onChange(subject);
    setText("");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={label}
          className={cn(
            "justify-between font-normal",
            !value && "text-muted-foreground",
            className,
          )}
        >
          <span className="truncate">{value || "Alege materia"}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput
            placeholder="Caută sau scrie materia"
            value={text}
            onValueChange={setText}
          />
          <CommandList>
            <CommandEmpty>Scrie numele materiei.</CommandEmpty>
            <CommandGroup>
              {SUBJECTS.map((s) => (
                <CommandItem key={s} value={s} onSelect={() => choose(s)}>
                  {s}
                </CommandItem>
              ))}
              {isNew && (
                <CommandItem value={typed} onSelect={() => choose(typed)}>
                  Folosește „{typed}”
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
