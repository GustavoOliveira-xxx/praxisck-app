import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String j1 = sc.nextLine().trim().toLowerCase();
        String j2 = sc.nextLine().trim().toLowerCase();
        boolean ok1 = j1.equals("pedra") || j1.equals("papel") || j1.equals("tesoura");
        boolean ok2 = j2.equals("pedra") || j2.equals("papel") || j2.equals("tesoura");
        if (!ok1 || !ok2) {
            System.out.println("Jogada inválida");
        } else if (j1.equals(j2)) {
            System.out.println("Empate");
        } else if ((j1.equals("pedra") && j2.equals("tesoura"))
                || (j1.equals("tesoura") && j2.equals("papel"))
                || (j1.equals("papel") && j2.equals("pedra"))) {
            System.out.println("Jogador 1 vence");
        } else {
            System.out.println("Jogador 2 vence");
        }
    }
}
