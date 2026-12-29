"use client";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/utilities/swr/useAuth";
import frontendFetch from "@/utilities/frontendFetch";
import { useDisclosure } from "@/utilities/useDisclosure";
import GameModal from "./game-modal";
import GameCover from "./game-cover";
import { Skeleton } from "@heroui/react";
import { BiSolidMessageAltError } from "react-icons/bi";
import CopyBubbles from "../copy/copy-bubbles";
import { IoLibrary } from "react-icons/io5";
import usePermissions from "@/utilities/swr/usePermissions";
import BoardGameGeek from "../boardgamegeek/board-game-geek";
import { GameWithCopies } from "@/types/models";

interface GameCardProps {
  gameIn?: GameWithCopies;
  gameId: number;
  archived?: boolean;
  /**
   * Refreshes the list this card belongs to. Preferred over the card refetching
   * itself: an edit can delete the game or move a copy to another card, and
   * /game/:id returns copies from every collection, not just the one on screen.
   */
  onModalClose?: () => void;
}

function GameCard(props: GameCardProps) {
  const { gameIn, gameId, archived, onModalClose: onParentRefresh } = props;

  const [game, setData] = useState<GameWithCopies | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [readOnly, setReadOnly] = useState(true);
  const { permissions } = usePermissions();

  useEffect(() => {
    if(archived) {
      setReadOnly(true);
    } else if (permissions.user?.data) {
      if (permissions.user.data.superAdmin) {
        setReadOnly(false);
      } else if (game) {
        if (
          permissions.organizations.data?.filter(
            (d) =>
              d.organizationId == game.organizationId && d.admin === true
          ).length > 0
        ) {
          setReadOnly(false);
        } else {
          setReadOnly(true);
        }
      } else {
        setReadOnly(true);
      }
    } else {
      setReadOnly(true);
    }
  }, [permissions.user?.data, permissions.organizations?.data, archived, game]);

  const session = useAuth();

  const onModalClose = () => {
    if (onParentRefresh) {
      onParentRefresh();
      return;
    }

    frontendFetch("GET", "/game/" + gameId, null, session?.data?.token)
      .then((res) => res.json())
      .then((data) => {
        setData(data);
        setLoading(false);
      })
      .catch((err) => {});
  };

  const disclosure = useDisclosure({
    onClose: onModalClose,
  });
  const { isOpen, onOpen, onClose } = disclosure;

  useEffect(() => {
    if (gameIn) {
      setData(gameIn);
      setLoading(false);
    } else {
      frontendFetch("GET", "/game/" + gameId, null, session?.data?.token)
        .then((res) => res.json())
        .then((data) => {
          setData(data);
          setLoading(false);
        })
        .catch((err) => {});
    }
  }, [gameIn, gameId, session?.data?.token]);

  if (isLoading) {
    return (
      <div className="flex items-center border-2 w-full sm:w-100 h-46 bg-gwdarkblue hover:bg-gwgreen/20 border-slate-800">
        <div className="flex-col p-3 w-24">
          <IoLibrary size={64} className="text-slate-800" />
        </div>
        <div className="flex-col pr-3 w-full">
          <Skeleton className="rounded-lg">
            <div className="inline-block align-middle h-full"></div>
          </Skeleton>
        </div>
      </div>
    );
  }

  if (!game) {
    return "";
  }

  return (
    <div className="w-full sm:w-100">
      {/* A read-only card has nothing to open, so it isn't a button. */}
      <div
        {...(readOnly
          ? {}
          : {
              role: "button",
              tabIndex: 0,
              "aria-label": "Edit " + (game.name !== "" ? game.name : "game"),
              onClick: onOpen,
              onKeyDown: (e: React.KeyboardEvent) => {
                // Only the card itself activates on Enter/Space; anything bubbling
                // up from a descendant (a nested control, a portalled modal) keeps
                // its own default — otherwise preventDefault() here eats e.g. every
                // space typed into a field.
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpen();
                }
              },
            })}
        className={`flex items-center border-2 border-gwblue w-full h-46 bg-gwdarkblue ${
          readOnly ? "" : "hover:bg-gwgreen/20 cursor-pointer"
        }`}
      >
        <div className="flex-col p-3 w-40">
          <GameCover game={game} />
        </div>
        <div className="flex-col pr-3 w-full">
          <span className="inline-block align-middle h-full">
            <span className="font-bold">{game.name !== "" ? game.name : "[unknown name]"}</span>

            <BoardGameGeek game={game} />

            <CopyBubbles
              game={game}
              disclosure={disclosure}
              bubbleStyle={"statusOnly"}
              archived={archived}
            />
          </span>
        </div>
      </div>
      <GameModal disclosure={disclosure} gameIn={game} gameId={game.id} />
    </div>
  );
}

export default React.memo(GameCard);
