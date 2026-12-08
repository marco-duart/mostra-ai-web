import { useId, useState } from "react";
import { ExternalLink } from "lucide-react";
import { styled } from "@/theme/stitches.config";
import { Card } from "@/components/ui/Card";
import type { StoreJob } from "@/types/domain";
import { JOBS_COLLAPSED_LIMIT, closesAtLabel, jobDetails, jobsToShow } from "@/lib/jobs";

const List = styled("ul", {
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "flex",
  flexDirection: "column",
  gap: "$3",
});

const Item = styled("li", {
  margin: 0,
});

const JobCard = styled(Card, {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "$4",
  padding: "$4",
});

const JobInfo = styled("div", { minWidth: 0 });

const JobTitle = styled("h3", {
  margin: 0,
  fontSize: "$md",
  fontWeight: "$semibold",
  overflowWrap: "anywhere",
});

const JobMeta = styled("p", {
  margin: 0,
  marginTop: "$1",
  fontSize: "$sm",
  color: "$textMuted",
  overflowWrap: "anywhere",
});

const ApplyLink = styled("a", {
  flexShrink: 0,
  display: "inline-flex",
  alignItems: "center",
  gap: "$1",
  padding: "$2 $3",
  borderRadius: "$pill",
  border: "1px solid $primaryBorder",
  fontSize: "$sm",
  fontWeight: "$medium",
  color: "$primary",
  transition: "background-color 140ms ease, border-color 140ms ease",
  "&:hover": { backgroundColor: "$primarySoft" },
  "&:focus-visible": {
    outline: "none",
    boxShadow: "0 0 0 2px $colors$primaryBorder",
  },
  "&:active": { transform: "translateY(1px)" },
});

const ShowAllButton = styled("button", {
  marginTop: "$3",
  padding: "$2 $3",
  borderRadius: "$pill",
  border: "1px solid transparent",
  background: "none",
  cursor: "pointer",
  fontFamily: "inherit",
  fontSize: "$sm",
  fontWeight: "$medium",
  color: "$primary",
  "&:hover": { backgroundColor: "$primarySoft", borderColor: "$primaryBorder" },
  "&:focus-visible": {
    outline: "none",
    borderColor: "$primaryBorder",
    boxShadow: "0 0 0 2px $colors$primaryBorder",
  },
});

interface Props {
  jobs: StoreJob[];
}

/**
 * Lista "Estamos contratando": até 5 vagas, o resto atrás de "Ver todas as vagas" (que vira "Mostrar menos vagas"). A seção inteira (título incluído)
 * fica a cargo de quem usa; sem vagas não renderiza nada.
 */
export function StoreJobs({ jobs }: Props) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  if (!jobs.length) return null;
  const { items } = jobsToShow(jobs, expanded);
  const canToggle = jobs.length > JOBS_COLLAPSED_LIMIT;

  return (
    <>
      <List id={listId}>
        {items.map((job) => {
          const details = jobDetails(job).join(" · ");
          const deadline = closesAtLabel(job);
          return (
            <Item key={job.id}>
              <JobCard>
                <JobInfo>
                  <JobTitle>{job.title}</JobTitle>
                  {details ? <JobMeta>{details}</JobMeta> : null}
                  {deadline ? <JobMeta>{deadline}</JobMeta> : null}
                </JobInfo>
                <ApplyLink
                  href={job.public_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Ver vaga: ${job.title} (abre em nova aba)`}
                >
                  Ver vaga <ExternalLink size={14} aria-hidden="true" />
                </ApplyLink>
              </JobCard>
            </Item>
          );
        })}
      </List>
      {canToggle ? (
        <ShowAllButton
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Mostrar menos vagas" : `Ver todas as vagas (${jobs.length})`}
        </ShowAllButton>
      ) : null}
    </>
  );
}
